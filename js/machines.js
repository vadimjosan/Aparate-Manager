import { renderProductsSection } from "./products.js";

export function getMachineTypeLabel(type) {
  return type === "snack" ? "Aparat Snack-uri" : "Aparat Cafea";
}

export function normalizeMachines(location) {
  const counters = {
    coffee: 0,
    snack: 0
  };

  location.machines = (location.machines || []).map((machine) => {
    counters[machine.type] += 1;
    return {
      ...machine,
      sequence: counters[machine.type],
      displayName: `${getMachineTypeLabel(machine.type)} ${counters[machine.type]}`
    };
  });

  return location;
}

export function openMachineModal(app, locationId, machineId = null) {
  const location = app.getLocation(locationId);
  const machine = location?.machines?.find((item) => item.id === machineId) || null;

  app.openModal({
    title: machine ? "Editeaza aparat" : "Adauga aparat",
    description: "Selecteaza tipul aparatului si adauga o fotografie pentru identificare rapida.",
    icon: "pending_actions",
    body: `
      <div class="field-group">
        <label for="machineType">Tip aparat</label>
        <select id="machineType" name="type" required>
          <option value="coffee" ${machine?.type === "coffee" ? "selected" : ""}>Aparat Cafea</option>
          <option value="snack" ${machine?.type === "snack" ? "selected" : ""}>Aparat Snack-uri</option>
        </select>
      </div>
      <div class="field-group image-input-shell">
        <label for="machineImageFile">Fotografie aparat</label>
        <input id="machineImageFile" name="imageFile" type="file" accept="image/*" />
        <div class="image-preview" data-preview-shell="machine">
          ${
            machine?.image
              ? `<img src="${machine.image}" alt="${app.escapeAttribute(machine.displayName || "Imagine aparat")}" loading="lazy" />`
              : `<span class="helper-text">Adauga o poza pentru identificare rapida.</span>`
          }
        </div>
      </div>
    `,
    submitText: machine ? "Salveaza aparatul" : "Adauga aparatul",
    onReady: (form) => app.bindImagePreview(form, "machineImageFile", "machine"),
    onSubmit: async (formData, form) => {
      const imageData = await app.readImageInput(form.querySelector("#machineImageFile"));
      const payload = {
        id: machine?.id || crypto.randomUUID(),
        type: formData.get("type"),
        image: imageData || machine?.image || "",
        createdAt: machine?.createdAt || new Date().toISOString(),
        products: machine?.products || []
      };

      if (machine) {
        app.updateMachine(locationId, payload);
        app.notify("Aparatul a fost actualizat.", "success");
      } else {
        app.addMachine(locationId, payload);
        app.notify("Aparat adaugat.", "success");
      }
    }
  });
}

function formatDate(dateValue) {
  return new Intl.DateTimeFormat("ro-RO", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(dateValue));
}

function renderHeaderIconButton(action, icon, label, extraData = "") {
  return `
    <button
      type="button"
      class="icon-button icon-button-small"
      data-action="${action}"
      aria-label="${label}"
      title="${label}"
      ${extraData}
    >
      <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
    </button>
  `;
}

function renderMachineThumb(app, machine) {
  if (!machine.image) {
    return `
      <div class="machine-compact-thumb machine-compact-thumb-empty">
        <span class="material-symbols-outlined" aria-hidden="true">pending_actions</span>
      </div>
    `;
  }

  return `
    <div class="machine-compact-thumb">
      <img src="${machine.image}" alt="${app.escapeAttribute(machine.displayName)}" loading="lazy" />
    </div>
  `;
}

export function renderMachinesSection(app, location) {
  const filter = app.state.preferences.machineFilter;
  const machines = (location.machines || []).filter(
    (machine) => filter === "all" || machine.type === filter
  );

  return `
    <section class="view-shell">
      <div class="section-heading">
        <div>
          <h3>Aparate</h3>
          <p class="helper-text">Apasa pe un aparat pentru a vedea detaliile complete.</p>
        </div>
        <button
          type="button"
          class="primary-button"
          data-action="open-machine-modal"
          data-location-id="${location.id}"
        >
          Adauga aparat
        </button>
      </div>

      <div class="chip-group" aria-label="Filtru aparate">
        <button type="button" class="chip ${filter === "all" ? "is-active" : ""}" data-action="set-machine-filter" data-filter="all">Toate</button>
        <button type="button" class="chip ${filter === "coffee" ? "is-active" : ""}" data-action="set-machine-filter" data-filter="coffee">Cafea</button>
        <button type="button" class="chip ${filter === "snack" ? "is-active" : ""}" data-action="set-machine-filter" data-filter="snack">Snack-uri</button>
      </div>

      ${
        machines.length
          ? `<div class="machine-list">
              ${machines
                .map((machine) => {
                  const productCount = (machine.products || []).length;
                  return `
                    <article
                      class="machine-card machine-card-compact"
                      data-machine-id="${machine.id}"
                      data-location-id="${location.id}"
                      data-swipe-card="machine"
                      role="button"
                      tabindex="0"
                      aria-label="Deschide ${app.escapeAttribute(machine.displayName)}"
                    >
                      <div class="machine-card-compact-main">
                        ${renderMachineThumb(app, machine)}
                        <div class="machine-card-compact-copy">
                          <span class="tag">${getMachineTypeLabel(machine.type)}</span>
                          <h4>${app.escapeHTML(machine.displayName)}</h4>
                          <p class="helper-text">
                            ${
                              machine.type === "snack"
                                ? `${productCount} produse configurate`
                                : "Aparat cafea"
                            }
                          </p>
                        </div>
                      </div>
                      <div class="card-actions card-actions-compact">
                        ${renderHeaderIconButton("edit-machine", "edit", "Editeaza aparatul", `data-location-id="${location.id}" data-machine-id="${machine.id}"`)}
                        ${renderHeaderIconButton("delete-machine", "delete", "Sterge aparatul", `data-location-id="${location.id}" data-machine-id="${machine.id}"`)}
                      </div>
                    </article>
                  `;
                })
                .join("")}
            </div>`
          : `<div class="empty-state">
              <div class="empty-state-icon">
                <span class="material-symbols-outlined" aria-hidden="true">pending_actions</span>
              </div>
              <h4>Nu exista aparate pentru filtrul selectat</h4>
              <p>Adauga un aparat nou sau schimba filtrul pentru a vedea toate intrarile.</p>
            </div>`
      }
    </section>
  `;
}

function renderMachineViewer(app, machine) {
  if (!machine.image) {
    return `
      <div class="machine-image">
        <div class="media-placeholder">
          <span class="material-symbols-outlined" aria-hidden="true">image</span>
        </div>
      </div>
    `;
  }

  return `
    <div class="machine-image">
      <img src="${machine.image}" alt="${app.escapeAttribute(machine.displayName)}" loading="lazy" />
      <div class="media-actions">
        <button
          type="button"
          class="icon-button"
          data-action="view-machine-image"
          data-image="${machine.image}"
          data-image-alt="${app.escapeAttribute(machine.displayName)}"
          aria-label="Vizualizeaza imaginea aparatului"
        >
          <span class="material-symbols-outlined" aria-hidden="true">visibility</span>
        </button>
      </div>
    </div>
  `;
}

export function renderMachineDetail(app, locationId, machineId) {
  const location = app.getLocation(locationId);
  const machine = app.findMachine(locationId, machineId);

  if (!location || !machine) {
    return `
      <div class="empty-state">
        <div class="empty-state-icon">
          <span class="material-symbols-outlined" aria-hidden="true">device_unknown</span>
        </div>
        <h4>Aparatul nu a fost gasit</h4>
        <p>Este posibil sa fi fost sters sau sa nu mai existe in locatia curenta.</p>
      </div>
    `;
  }

  const productCount = (machine.products || []).length;

  return `
    <section class="page-header">
      <div>
        <p class="eyebrow">Aparat activ</p>
        <h2>${app.escapeHTML(machine.displayName)}</h2>
        <p>${app.escapeHTML(location.name)}</p>
      </div>
      <div class="inline-actions">
        ${renderHeaderIconButton("back-to-location", "arrow_back", "Inapoi la locatie", `data-location-id="${location.id}"`)}
        ${renderHeaderIconButton("edit-machine", "edit", "Editeaza aparatul", `data-location-id="${location.id}" data-machine-id="${machine.id}"`)}
        ${renderHeaderIconButton("delete-machine", "delete", "Sterge aparatul", `data-location-id="${location.id}" data-machine-id="${machine.id}"`)}
      </div>
    </section>

    <section class="detail-grid">
      <article class="detail-card">
        <div class="detail-header">
          <div>
            <h3>Detalii aparat</h3>
            <p class="helper-text">Informatii generale si identificare vizuala.</p>
          </div>
          <span class="tag">${getMachineTypeLabel(machine.type)}</span>
        </div>
        <div class="info-grid">
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">tag</span>
            <div class="info-tile-copy">
              <span class="label-line">Cod intern</span>
              <span class="data-line">${machine.sequence}</span>
            </div>
          </div>
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">schedule</span>
            <div class="info-tile-copy">
              <span class="label-line">Creat</span>
              <span class="data-line">${formatDate(machine.createdAt)}</span>
            </div>
          </div>
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">inventory_2</span>
            <div class="info-tile-copy">
              <span class="label-line">Produse</span>
              <span class="data-line">${productCount} total</span>
            </div>
          </div>
        </div>
        ${renderMachineViewer(app, machine)}
      </article>
    </section>

    ${
      machine.type === "snack"
        ? renderProductsSection(app, location.id, machine)
        : `<section class="detail-card">
            <h3>Produse</h3>
            <p class="helper-text">Aparatele de cafea nu au lista de produse in aceasta versiune.</p>
          </section>`
    }
  `;
}
