(() => {
  // js/storage.js
  var STORAGE_KEY = "aparate-manager-state";
  var BACKUP_KEY = "aparate-manager-backups";
  var MAX_BACKUPS = 12;
  var memoryStore = {};
  function getStorage() {
    try {
      return window.localStorage;
    } catch (error) {
      return {
        getItem(key) {
          return key in memoryStore ? memoryStore[key] : null;
        },
        setItem(key, value) {
          memoryStore[key] = String(value);
        }
      };
    }
  }
  function createDefaultState() {
    return {
      version: 1,
      theme: "light",
      locations: [],
      preferences: {
        locationSearch: "",
        machineFilter: "all"
      },
      meta: {
        createdAt: (/* @__PURE__ */ new Date()).toISOString(),
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
  }
  function safeJsonParse(value, fallback) {
    if (!value) {
      return fallback;
    }
    try {
      return JSON.parse(value);
    } catch (error) {
      console.warn("Nu s-a putut citi JSON din storage.", error);
      return fallback;
    }
  }
  function loadState() {
    const loaded = safeJsonParse(getStorage().getItem(STORAGE_KEY), null);
    if (!loaded || typeof loaded !== "object") {
      return createDefaultState();
    }
    return {
      ...createDefaultState(),
      ...loaded,
      preferences: {
        ...createDefaultState().preferences,
        ...loaded.preferences || {}
      },
      meta: {
        ...createDefaultState().meta,
        ...loaded.meta || {}
      }
    };
  }
  function saveState(state) {
    const payload = {
      ...state,
      meta: {
        ...state.meta || {},
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
    getStorage().setItem(STORAGE_KEY, JSON.stringify(payload));
    addBackup(payload);
    return payload;
  }
  function addBackup(state) {
    const backups = getBackups();
    const snapshot = {
      id: crypto.randomUUID(),
      createdAt: (/* @__PURE__ */ new Date()).toISOString(),
      summary: buildBackupSummary(state),
      state
    };
    backups.unshift(snapshot);
    getStorage().setItem(
      BACKUP_KEY,
      JSON.stringify(backups.slice(0, MAX_BACKUPS))
    );
  }
  function buildBackupSummary(state) {
    const locations = state.locations || [];
    const machines = locations.flatMap((location) => location.machines || []);
    const products = machines.flatMap((machine) => machine.products || []);
    return {
      locations: locations.length,
      machines: machines.length,
      products: products.length
    };
  }
  function getBackups() {
    return safeJsonParse(getStorage().getItem(BACKUP_KEY), []);
  }
  function restoreBackup(backupId) {
    const backup = getBackups().find((item) => item.id === backupId);
    if (!backup) {
      return null;
    }
    saveState(backup.state);
    return backup.state;
  }
  function exportState(state) {
    return JSON.stringify(
      {
        ...state,
        exportedAt: (/* @__PURE__ */ new Date()).toISOString()
      },
      null,
      2
    );
  }
  function importState(rawJson) {
    const parsed = JSON.parse(rawJson);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.locations)) {
      throw new Error("Fisierul importat nu are structura valida.");
    }
    const nextState = {
      ...createDefaultState(),
      ...parsed,
      meta: {
        ...parsed.meta || {},
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
    return saveState(nextState);
  }
  function saveStateWithoutBackup(state) {
    const payload = {
      ...state,
      meta: {
        ...state.meta || {},
        updatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
    getStorage().setItem(STORAGE_KEY, JSON.stringify(payload));
    return payload;
  }

  // js/gallery.js
  function createGalleryController() {
    const viewer = document.getElementById("galleryViewer");
    const image = document.getElementById("galleryImage");
    const stage = document.getElementById("galleryStage");
    const state = {
      isOpen: false,
      scale: 1,
      rotation: 0,
      translateX: 0,
      translateY: 0,
      pointers: /* @__PURE__ */ new Map(),
      lastPinchDistance: 0
    };
    function applyTransform() {
      image.style.transform = `translate(${state.translateX}px, ${state.translateY}px) scale(${state.scale}) rotate(${state.rotation}deg)`;
    }
    function reset() {
      state.scale = 1;
      state.rotation = 0;
      state.translateX = 0;
      state.translateY = 0;
      state.pointers.clear();
      state.lastPinchDistance = 0;
      applyTransform();
    }
    function open(src, alt = "Imagine selectata") {
      image.src = src;
      image.alt = alt;
      reset();
      state.isOpen = true;
      viewer.classList.add("is-open");
      viewer.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
    }
    function close() {
      state.isOpen = false;
      viewer.classList.remove("is-open");
      viewer.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "";
      image.removeAttribute("src");
    }
    function zoom(delta) {
      state.scale = Math.min(4, Math.max(0.8, state.scale + delta));
      applyTransform();
    }
    function rotate() {
      state.rotation += 90;
      applyTransform();
    }
    function getDistance() {
      const points = [...state.pointers.values()];
      if (points.length < 2) {
        return 0;
      }
      const [first, second] = points;
      return Math.hypot(second.x - first.x, second.y - first.y);
    }
    image.addEventListener("pointerdown", (event) => {
      image.setPointerCapture(event.pointerId);
      state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    image.addEventListener("pointermove", (event) => {
      if (!state.isOpen || !state.pointers.has(event.pointerId)) {
        return;
      }
      const previous = state.pointers.get(event.pointerId);
      state.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (state.pointers.size === 1) {
        state.translateX += event.clientX - previous.x;
        state.translateY += event.clientY - previous.y;
        applyTransform();
        return;
      }
      const distance = getDistance();
      if (state.lastPinchDistance) {
        const delta = (distance - state.lastPinchDistance) / 180;
        state.scale = Math.min(4, Math.max(0.8, state.scale + delta));
        applyTransform();
      }
      state.lastPinchDistance = distance;
    });
    function releasePointer(event) {
      state.pointers.delete(event.pointerId);
      if (state.pointers.size < 2) {
        state.lastPinchDistance = 0;
      }
    }
    image.addEventListener("pointerup", releasePointer);
    image.addEventListener("pointercancel", releasePointer);
    viewer.addEventListener("click", (event) => {
      const action = event.target.closest("[data-gallery-action]")?.dataset.galleryAction;
      if (action === "zoomIn") {
        zoom(0.2);
      }
      if (action === "zoomOut") {
        zoom(-0.2);
      }
      if (action === "rotate") {
        rotate();
      }
      if (event.target.closest("[data-gallery-close='true']")) {
        close();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (!state.isOpen) {
        return;
      }
      if (event.key === "Escape") {
        close();
      }
      if (event.key === "+") {
        zoom(0.2);
      }
      if (event.key === "-") {
        zoom(-0.2);
      }
    });
    stage.addEventListener("wheel", (event) => {
      if (!state.isOpen) {
        return;
      }
      event.preventDefault();
      zoom(event.deltaY > 0 ? -0.12 : 0.12);
    });
    return {
      open,
      close
    };
  }

  // js/products.js
  function formatMoney(value) {
    const numeric = Number(value || 0);
    return `${numeric.toFixed(0)} MDL`;
  }
  function compareProductCodes(first, second) {
    return String(first.slotNumber || "").localeCompare(
      String(second.slotNumber || ""),
      "ro",
      { numeric: true, sensitivity: "base" }
    );
  }
  function renderIconButton(action, icon, label, extraData = "") {
    return `
    <button
      type="button"
      class="icon-button icon-button-tiny"
      data-action="${action}"
      aria-label="${label}"
      title="${label}"
      ${extraData}
    >
      <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
    </button>
  `;
  }
  function openProductModal(app2, locationId, machineId, productId = null) {
    const machine = app2.findMachine(locationId, machineId);
    const product = machine?.products?.find((item) => item.id === productId) || null;
    app2.openModal({
      title: product ? "Editeaza produs" : "Adauga produs",
      description: "Completeaza codul, denumirea, pretul si fotografia produsului.",
      icon: "inventory_2",
      body: `
      <div class="field-group">
        <label for="productSlot">Cod produs</label>
        <input id="productSlot" name="slotNumber" type="text" inputmode="text" required maxlength="12" placeholder="Ex: A32" value="${app2.escapeAttribute(product?.slotNumber || "")}" />
      </div>
      <div class="field-group">
        <label for="productName">Denumire produs</label>
        <input id="productName" name="name" type="text" required maxlength="80" value="${app2.escapeAttribute(product?.name || "")}" />
      </div>
      <div class="field-group">
        <label for="productPrice">Pret</label>
        <input id="productPrice" name="price" type="number" step="0.01" min="0" required value="${app2.escapeAttribute(product?.price || "")}" />
      </div>
      <div class="field-group image-input-shell">
        <label for="productImageFile">Poza produs</label>
        <input id="productImageFile" name="imageFile" type="file" accept="image/*" />
        <div class="image-preview" data-preview-shell="product">
          ${product?.image ? `<img src="${product.image}" alt="${app2.escapeAttribute(product.name)}" loading="lazy" />` : `<span class="helper-text">Previzualizarea imaginii apare aici.</span>`}
        </div>
        <p class="helper-text">Imaginea este salvata local pentru acces offline.</p>
      </div>
    `,
      submitText: product ? "Salveaza produsul" : "Adauga produs",
      onReady: (form) => app2.bindImagePreview(form, "productImageFile", "product"),
      onSubmit: async (formData, form) => {
        const imageData = await app2.readImageInput(form.querySelector("#productImageFile"));
        const payload = {
          id: product?.id || crypto.randomUUID(),
          slotNumber: formData.get("slotNumber").trim().toUpperCase(),
          name: formData.get("name").trim(),
          price: Number(formData.get("price")),
          image: imageData || product?.image || "",
          createdAt: product?.createdAt || (/* @__PURE__ */ new Date()).toISOString()
        };
        if (product) {
          app2.updateProduct(locationId, machineId, payload);
          app2.notify("Produs actualizat.", "success");
        } else {
          app2.addProduct(locationId, machineId, payload);
          app2.notify("Produs adaugat.", "success");
        }
      }
    });
  }
  function renderProductsSection(app2, locationId, machine) {
    const products = [...machine.products || []].sort(compareProductCodes);
    return `
    <section class="machine-products">
      <div class="section-heading">
        <div>
          <h4>Produse</h4>
          <p class="helper-text">Lista este compacta pentru aparate cu multe sloturi.</p>
        </div>
        <button
          type="button"
          class="secondary-button"
          data-action="open-product-modal"
          data-location-id="${locationId}"
          data-machine-id="${machine.id}"
        >
          Adauga produs
        </button>
      </div>
      ${products.length ? `<div class="products-compact-list">
              ${products.map(
      (product) => `
                    <article class="product-row">
                      <div class="product-row-main">
                        <span class="product-code">${app2.escapeHTML(product.slotNumber)}</span>
                        <span class="product-inline-separator" aria-hidden="true">|</span>
                        <span class="product-price-inline">${formatMoney(product.price)}</span>
                        <span class="product-inline-separator" aria-hidden="true">|</span>
                        <span class="product-name-inline">${app2.escapeHTML(product.name)}</span>
                      </div>
                      <div class="product-row-actions">
                        ${product.image ? renderIconButton(
        "view-product-image",
        "visibility",
        "Vezi imaginea produsului",
        `data-image="${product.image}" data-image-alt="${app2.escapeAttribute(product.name)}"`
      ) : ""}
                        ${renderIconButton(
        "edit-product",
        "edit",
        "Editeaza produsul",
        `data-location-id="${locationId}" data-machine-id="${machine.id}" data-product-id="${product.id}"`
      )}
                        ${renderIconButton(
        "delete-product",
        "delete",
        "Sterge produsul",
        `data-location-id="${locationId}" data-machine-id="${machine.id}" data-product-id="${product.id}"`
      )}
                      </div>
                    </article>
                  `
    ).join("")}
            </div>` : `<div class="empty-state">
              <div class="empty-state-icon">
                <span class="material-symbols-outlined" aria-hidden="true">inventory_2</span>
              </div>
              <h4>Nu exista produse</h4>
              <p>Adauga primul produs pentru a completa aparatul de snack-uri.</p>
            </div>`}
    </section>
  `;
  }

  // js/machines.js
  function getMachineTypeLabel(type) {
    return type === "snack" ? "Aparat Snack-uri" : "Aparat Cafea";
  }
  function normalizeMachines(location) {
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
  function openMachineModal(app2, locationId, machineId = null) {
    const location = app2.getLocation(locationId);
    const machine = location?.machines?.find((item) => item.id === machineId) || null;
    app2.openModal({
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
          ${machine?.image ? `<img src="${machine.image}" alt="${app2.escapeAttribute(machine.displayName || "Imagine aparat")}" loading="lazy" />` : `<span class="helper-text">Adauga o poza pentru identificare rapida.</span>`}
        </div>
      </div>
    `,
      submitText: machine ? "Salveaza aparatul" : "Adauga aparatul",
      onReady: (form) => app2.bindImagePreview(form, "machineImageFile", "machine"),
      onSubmit: async (formData, form) => {
        const imageData = await app2.readImageInput(form.querySelector("#machineImageFile"));
        const payload = {
          id: machine?.id || crypto.randomUUID(),
          type: formData.get("type"),
          image: imageData || machine?.image || "",
          createdAt: machine?.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
          products: machine?.products || []
        };
        if (machine) {
          app2.updateMachine(locationId, payload);
          app2.notify("Aparatul a fost actualizat.", "success");
        } else {
          app2.addMachine(locationId, payload);
          app2.notify("Aparat adaugat.", "success");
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
  function renderMachineThumb(app2, machine) {
    if (!machine.image) {
      return `
      <div class="machine-compact-thumb machine-compact-thumb-empty">
        <span class="material-symbols-outlined" aria-hidden="true">pending_actions</span>
      </div>
    `;
    }
    return `
    <div class="machine-compact-thumb">
      <img src="${machine.image}" alt="${app2.escapeAttribute(machine.displayName)}" loading="lazy" />
    </div>
  `;
  }
  function renderMachinesSection(app2, location) {
    const filter = app2.state.preferences.machineFilter;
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

      ${machines.length ? `<div class="machine-list">
              ${machines.map((machine) => {
      const productCount = (machine.products || []).length;
      return `
                    <article
                      class="machine-card machine-card-compact"
                      data-machine-id="${machine.id}"
                      data-location-id="${location.id}"
                      data-swipe-card="machine"
                      role="button"
                      tabindex="0"
                      aria-label="Deschide ${app2.escapeAttribute(machine.displayName)}"
                    >
                      <div class="machine-card-compact-main">
                        ${renderMachineThumb(app2, machine)}
                        <div class="machine-card-compact-copy">
                          <span class="tag">${getMachineTypeLabel(machine.type)}</span>
                          <h4>${app2.escapeHTML(machine.displayName)}</h4>
                          <p class="helper-text">
                            ${machine.type === "snack" ? `${productCount} produse configurate` : "Aparat cafea"}
                          </p>
                        </div>
                      </div>
                      <div class="card-actions card-actions-compact">
                        ${renderHeaderIconButton("edit-machine", "edit", "Editeaza aparatul", `data-location-id="${location.id}" data-machine-id="${machine.id}"`)}
                        ${renderHeaderIconButton("delete-machine", "delete", "Sterge aparatul", `data-location-id="${location.id}" data-machine-id="${machine.id}"`)}
                      </div>
                    </article>
                  `;
    }).join("")}
            </div>` : `<div class="empty-state">
              <div class="empty-state-icon">
                <span class="material-symbols-outlined" aria-hidden="true">pending_actions</span>
              </div>
              <h4>Nu exista aparate pentru filtrul selectat</h4>
              <p>Adauga un aparat nou sau schimba filtrul pentru a vedea toate intrarile.</p>
            </div>`}
    </section>
  `;
  }
  function renderMachineViewer(app2, machine) {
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
      <img src="${machine.image}" alt="${app2.escapeAttribute(machine.displayName)}" loading="lazy" />
      <div class="media-actions">
        <button
          type="button"
          class="icon-button"
          data-action="view-machine-image"
          data-image="${machine.image}"
          data-image-alt="${app2.escapeAttribute(machine.displayName)}"
          aria-label="Vizualizeaza imaginea aparatului"
        >
          <span class="material-symbols-outlined" aria-hidden="true">visibility</span>
        </button>
      </div>
    </div>
  `;
  }
  function renderMachineDetail(app2, locationId, machineId) {
    const location = app2.getLocation(locationId);
    const machine = app2.findMachine(locationId, machineId);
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
        <h2>${app2.escapeHTML(machine.displayName)}</h2>
        <p>${app2.escapeHTML(location.name)}</p>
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
        ${renderMachineViewer(app2, machine)}
      </article>
    </section>

    ${machine.type === "snack" ? renderProductsSection(app2, location.id, machine) : `<section class="detail-card">
            <h3>Produse</h3>
            <p class="helper-text">Aparatele de cafea nu au lista de produse in aceasta versiune.</p>
          </section>`}
  `;
  }

  // js/locations.js
  function formatDate2(dateValue) {
    return new Intl.DateTimeFormat("ro-RO", {
      dateStyle: "medium"
    }).format(new Date(dateValue));
  }
  function formatCompactDate(dateValue) {
    return new Intl.DateTimeFormat("ro-RO", {
      day: "2-digit",
      month: "short",
      year: "numeric"
    }).format(new Date(dateValue));
  }
  function buildMapsEmbed(location) {
    const query = encodeURIComponent(location.address || location.name || "Google Maps");
    return `https://www.google.com/maps?q=${query}&output=embed`;
  }
  function getLocationStats(location) {
    const machines = location.machines || [];
    const products = machines.flatMap((machine) => machine.products || []);
    const coffeeCount = machines.filter((machine) => machine.type === "coffee").length;
    const snackCount = machines.filter((machine) => machine.type === "snack").length;
    return {
      machineCount: machines.length,
      productCount: products.length,
      coffeeCount,
      snackCount
    };
  }
  function renderEmptyState(title, text, icon = "explore_off") {
    return `
    <div class="empty-state">
      <div class="empty-state-icon">
        <span class="material-symbols-outlined" aria-hidden="true">${icon}</span>
      </div>
      <h4>${title}</h4>
      <p>${text}</p>
    </div>
  `;
  }
  function renderHeaderIconButton2(action, icon, label, extraData = "") {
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
  function renderStatCard(label, value, icon, caption) {
    return `
    <article class="stat-card">
      <div class="metric-top">
        <span class="metric-label">${label}</span>
        <span class="metric-icon material-symbols-outlined" aria-hidden="true">${icon}</span>
      </div>
      <strong>${value}</strong>
      <span class="metric-caption">${caption}</span>
    </article>
  `;
  }
  function openLocationModal(app2, locationId = null) {
    const location = locationId ? app2.getLocation(locationId) : null;
    app2.openModal({
      title: location ? "Editeaza locatia" : "Adauga locatie",
      description: "Completeaza detaliile locatiei si linkul Google Maps pentru acces rapid.",
      icon: "location_on",
      body: `
      <div class="field-group">
        <label for="locationName">Nume locatie</label>
        <input id="locationName" name="name" type="text" required maxlength="80" value="${app2.escapeAttribute(location?.name || "")}" />
      </div>
      <div class="field-group">
        <label for="locationAddress">Adresa completa</label>
        <textarea id="locationAddress" name="address" required>${app2.escapeHTML(location?.address || "")}</textarea>
      </div>
      <div class="field-group">
        <label for="locationMaps">Link Google Maps</label>
        <input id="locationMaps" name="mapsLink" type="url" placeholder="https://maps.google.com/..." value="${app2.escapeAttribute(location?.mapsLink || "")}" />
      </div>
    `,
      submitText: location ? "Salveaza locatia" : "Adauga locatia",
      onSubmit: async (formData) => {
        const payload = {
          id: location?.id || crypto.randomUUID(),
          name: formData.get("name").trim(),
          address: formData.get("address").trim(),
          mapsLink: formData.get("mapsLink").trim(),
          createdAt: location?.createdAt || (/* @__PURE__ */ new Date()).toISOString(),
          machines: location?.machines || []
        };
        if (location) {
          app2.updateLocation(payload);
          app2.notify("Locatia a fost actualizata.", "success");
        } else {
          app2.addLocation(payload);
          app2.notify("Locatie adaugata.", "success");
        }
      }
    });
  }
  function renderDashboard(app2) {
    const locations = app2.state.locations;
    const machines = locations.flatMap((location) => location.machines || []);
    const products = machines.flatMap((machine) => machine.products || []);
    const coffeeCount = machines.filter((machine) => machine.type === "coffee").length;
    const snackCount = machines.filter((machine) => machine.type === "snack").length;
    const latestLocations = [...locations].sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    return `
    <section class="hero-panel">
      <div class="hero-panel-copy">
        <p class="eyebrow">Control premium</p>
        <h2>Vezi rapid reteaua de automate si tot ce tine de stoc, aparate si locatii.</h2>
        <p>Interfata este optimizata pentru telefon, functioneaza offline si pastreaza datele local.</p>
      </div>
    </section>

    <section class="status-strip" aria-label="Rezumat operational">
      <article class="status-pill">
        <span class="material-symbols-outlined" aria-hidden="true">wifi</span>
        <div>
          <div class="label-line">Status retea</div>
          <div class="data-line">Online local</div>
        </div>
      </article>
      <article class="status-pill">
        <span class="material-symbols-outlined" aria-hidden="true">inventory_2</span>
        <div>
          <div class="label-line">Produse urmarite</div>
          <div class="data-line">${products.length} articole</div>
        </div>
      </article>
      <article class="status-pill">
        <span class="material-symbols-outlined" aria-hidden="true">coffee</span>
        <div>
          <div class="label-line">Cafea activa</div>
          <div class="data-line">${coffeeCount} aparate</div>
        </div>
      </article>
      <article class="status-pill">
        <span class="material-symbols-outlined" aria-hidden="true">local_shipping</span>
        <div>
          <div class="label-line">Backup</div>
          <div class="data-line">Sincron local</div>
        </div>
      </article>
    </section>

    <section class="stat-grid" aria-label="Statistici generale">
      ${renderStatCard("Total locatii", locations.length, "location_on", "puncte active")}
      ${renderStatCard("Total aparate", machines.length, "pending_actions", "unitati in retea")}
      ${renderStatCard("Aparate cafea", coffeeCount, "coffee", "zone beverage")}
      ${renderStatCard("Produse snack", products.length, "inventory_2", "sloturi configurate")}
    </section>

    <section class="view-shell">
      <div class="section-heading">
        <div>
          <h3>Locatii recente</h3>
          <p class="helper-text">Swipe dreapta in pagina unei locatii pentru a reveni rapid la lista.</p>
        </div>
        <button type="button" class="secondary-button" data-route-jump="locations">Vezi toate</button>
      </div>
      ${latestLocations.length ? `<div class="locations-grid">
              ${latestLocations.slice(0, 4).map((location) => renderLocationCard(app2, location)).join("")}
            </div>` : renderEmptyState(
      "Incepe cu prima locatie",
      "Adauga o locatie pentru a vedea statistici si aparatele conectate.",
      "add_business"
    )}
    </section>
  `;
  }
  function renderLocationCard(app2, location) {
    const stats = getLocationStats(location);
    const statusClass = stats.productCount > 0 ? "status-dot" : "status-dot is-warning";
    const statusLabel = stats.productCount > 0 ? "Stoc monitorizat" : "Fara produse";
    return `
    <article
      class="list-card"
      data-action="open-location"
      data-location-id="${location.id}"
      role="button"
      tabindex="0"
      aria-label="Deschide locatia ${app2.escapeAttribute(location.name)}"
      data-swipe-card="location"
    >
      <div class="card-title-row">
        <div>
          <h3>${app2.escapeHTML(location.name)}</h3>
          <p class="address-line">
            <span class="material-symbols-outlined" aria-hidden="true">location_on</span>
            ${app2.escapeHTML(location.address)}
          </p>
        </div>
        <div class="detail-actions">
          <span class="${statusClass}" aria-hidden="true"></span>
        </div>
      </div>
      <div class="toolbar-actions">
        <span class="tiny-pill">${statusLabel}</span>
        <span class="tiny-pill">${formatDate2(location.createdAt)}</span>
      </div>
      <div class="location-summary-grid">
        <div class="info-tile">
          <span class="mini-icon material-symbols-outlined" aria-hidden="true">pending_actions</span>
          <div class="info-tile-copy">
            <span class="label-line">Aparate</span>
            <span class="data-line">${stats.machineCount} unitati</span>
          </div>
        </div>
        <div class="info-tile">
          <span class="mini-icon material-symbols-outlined" aria-hidden="true">inventory_2</span>
          <div class="info-tile-copy">
            <span class="label-line">Produse</span>
            <span class="data-line">${stats.productCount} total</span>
          </div>
        </div>
      </div>
    </article>
  `;
  }
  function renderLocationsPage(app2) {
    const search = app2.state.preferences.locationSearch.toLowerCase().trim();
    const locations = app2.state.locations.filter((location) => {
      const haystack = `${location.name} ${location.address}`.toLowerCase();
      return haystack.includes(search);
    });
    return `
    <section class="page-header">
      <div>
        <p class="eyebrow">Locations</p>
        <h2>Administreaza locatiile</h2>
        <p>Cautare rapida si carduri premium pentru punctele active.</p>
      </div>
    </section>

    <label class="search-shell" aria-label="Cautare locatii">
      <span class="material-symbols-outlined" aria-hidden="true">search</span>
      <input
        type="search"
        id="locationSearch"
        placeholder="Search locations, addresses..."
        value="${app2.escapeAttribute(app2.state.preferences.locationSearch)}"
      />
    </label>

    <div class="chip-group" aria-label="Filtre rapide">
      <button type="button" class="chip is-active">All</button>
      <button type="button" class="chip">Recent</button>
      <button type="button" class="chip">High Traffic</button>
      <button type="button" class="chip">Needs Service</button>
    </div>

    ${locations.length ? `<div class="locations-grid">${locations.map((location) => renderLocationCard(app2, location)).join("")}</div>` : renderEmptyState(
      "Nicio locatie gasita",
      "Verifica termenul cautat sau adauga o locatie noua.",
      "explore_off"
    )}
  `;
  }
  function renderLocationDetail(app2, locationId) {
    const location = app2.getLocation(locationId);
    if (!location) {
      return renderEmptyState(
        "Locatia nu a fost gasita",
        "Este posibil sa fi fost stearsa sau sa nu mai existe in backup-ul curent.",
        "location_off"
      );
    }
    const stats = getLocationStats(location);
    return `
    <section class="page-header" data-swipe-back="true">
      <div>
        <p class="eyebrow">Locatie activa</p>
        <h2>${app2.escapeHTML(location.name)}</h2>
        <p>${app2.escapeHTML(location.address)}</p>
      </div>
      <div class="inline-actions">
        ${renderHeaderIconButton2("back-to-locations", "arrow_back", "Inapoi")}
        ${renderHeaderIconButton2("edit-location", "edit", "Editeaza locatia", `data-location-id="${location.id}"`)}
        ${renderHeaderIconButton2("delete-location", "delete", "Sterge locatia", `data-location-id="${location.id}"`)}
      </div>
    </section>

    <section class="detail-grid">
      <article class="detail-card">
        <div class="detail-header">
          <div>
            <h3>Informatii locatie</h3>
            <p class="helper-text">Date salvate local si disponibile offline.</p>
          </div>
          <span class="tag">${stats.machineCount} aparate</span>
        </div>
        <div class="info-grid">
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">pending_actions</span>
            <div class="info-tile-copy">
              <span class="label-line">Aparate</span>
              <span class="data-line">${stats.machineCount} unitati</span>
            </div>
          </div>
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">inventory_2</span>
            <div class="info-tile-copy">
              <span class="label-line">Produse</span>
              <span class="data-line">${stats.productCount} total</span>
            </div>
          </div>
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">coffee</span>
            <div class="info-tile-copy">
              <span class="label-line">Cafea</span>
              <span class="data-line">${stats.coffeeCount} aparate</span>
            </div>
          </div>
          <div class="info-tile">
            <span class="mini-icon material-symbols-outlined" aria-hidden="true">fastfood</span>
            <div class="info-tile-copy">
              <span class="label-line">Snack</span>
              <span class="data-line">${stats.snackCount} aparate</span>
            </div>
          </div>
        </div>
        <div class="toolbar-actions">
          ${app2.safeUrl(location.mapsLink) ? `<a class="map-link-button" href="${app2.safeUrl(location.mapsLink)}" target="_blank" rel="noreferrer">
                  <span class="material-symbols-outlined" aria-hidden="true">map</span>
                  <span>Deschide in Google Maps</span>
                </a>` : ""}
        </div>
      </article>

      <article class="map-card">
        <div class="section-heading">
          <div>
            <h3>Map Preview</h3>
            <p class="helper-text">Previzualizare folosind adresa completata. Daca embed-ul este restrictionat, foloseste butonul extern.</p>
          </div>
        </div>
        <div class="map-frame-shell">
          <iframe
            title="Previzualizare harta pentru ${app2.escapeAttribute(location.name)}"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            src="${buildMapsEmbed(location)}"
          ></iframe>
        </div>
      </article>
    </section>

    ${renderMachinesSection(app2, location)}
  `;
  }
  function renderSettingsPage(app2) {
    const backups = app2.getBackups();
    const isDarkTheme = app2.state.theme === "dark";
    const themeStateLabel = isDarkTheme ? "Dark activa" : "Light activa";
    const themeStateText = isDarkTheme ? "Tema activa acum este dark mode." : "Tema activa acum este light mode.";
    return `
    <section class="page-header">
      <div>
        <p class="eyebrow">Configurare</p>
        <h2>Setari si backup</h2>
        <p>Exporta, importa sau restaureaza rapid datele locale.</p>
      </div>
    </section>

    <section class="settings-stack">
      <article class="settings-card settings-profile-card">
        <div class="settings-profile-shell">
          <div class="settings-avatar">
            <span class="material-symbols-outlined" aria-hidden="true">person</span>
            <span class="settings-avatar-status" aria-hidden="true"></span>
          </div>
          <div class="settings-profile-copy">
            <h3>Operator principal</h3>
            <p>Management local \u2022 ID: ${String((app2.state.meta?.createdAt || "").slice(0, 10) || "0000").replaceAll("-", "")}</p>
          </div>
        </div>
        <button type="button" class="icon-button" aria-label="Editeaza profilul" title="Profil demo">
          <span class="material-symbols-outlined" aria-hidden="true">edit</span>
        </button>
      </article>

      <article class="settings-card">
        <div class="section-heading">
          <div>
            <h3>App Configuration</h3>
            <p>Setari de baza pentru folosire si administrare locala.</p>
          </div>
        </div>

        <div class="settings-list">
          <label class="settings-row settings-row-toggle" for="themePreferenceToggle">
            <div class="settings-row-main">
              <span class="settings-row-icon material-symbols-outlined" aria-hidden="true">dark_mode</span>
              <div>
                <strong>Dark Mode</strong>
                <p>Comuta instant intre temele light si dark.</p>
                <span class="theme-state-pill">${themeStateLabel}</span>
                <p class="theme-state-text">${themeStateText}</p>
              </div>
            </div>
            <span class="toggle-switch">
              <input
                id="themePreferenceToggle"
                type="checkbox"
                ${app2.state.theme === "dark" ? "checked" : ""}
                role="switch"
                aria-checked="${isDarkTheme ? "true" : "false"}"
                aria-label="Activeaza dark mode"
              />
              <span class="toggle-slider" aria-hidden="true"></span>
            </span>
          </label>

          <button type="button" class="settings-row">
            <div class="settings-row-main">
              <span class="settings-row-icon material-symbols-outlined" aria-hidden="true">notifications_active</span>
              <div>
                <strong>Notifications</strong>
                <p>Alerte pentru service si stoc.</p>
              </div>
            </div>
            <span class="material-symbols-outlined settings-chevron" aria-hidden="true">chevron_right</span>
          </button>

          <button type="button" class="settings-row">
            <div class="settings-row-main">
              <span class="settings-row-icon material-symbols-outlined" aria-hidden="true">manage_accounts</span>
              <div>
                <strong>Account Settings</strong>
                <p>Setari pregatite pentru versiuni viitoare.</p>
              </div>
            </div>
            <span class="material-symbols-outlined settings-chevron" aria-hidden="true">chevron_right</span>
          </button>
        </div>
      </article>

      <article class="settings-card">
        <div class="section-heading">
          <div>
            <h3>Backup & Data</h3>
            <p>Export rapid pentru backup manual sau mutare pe alt dispozitiv.</p>
          </div>
          <span class="tag">Offline Sync</span>
        </div>
        <div class="status-strip settings-status-strip">
          <article class="status-pill">
            <span class="material-symbols-outlined" aria-hidden="true">cloud_done</span>
            <div>
              <div class="label-line">Sync</div>
              <div class="data-line">Offline sync activ</div>
            </div>
          </article>
          <article class="status-pill">
            <span class="material-symbols-outlined" aria-hidden="true">schedule</span>
            <div>
              <div class="label-line">Ultima sync</div>
              <div class="data-line">${formatCompactDate(app2.state.meta?.updatedAt || (/* @__PURE__ */ new Date()).toISOString())}</div>
            </div>
          </article>
        </div>
        <div class="button-row">
          <button type="button" class="primary-button" data-action="export-json">Export JSON</button>
          <button type="button" class="secondary-button" data-action="import-json">Import JSON</button>
        </div>
      </article>

      <article class="settings-card">
        <div class="section-heading">
          <div>
            <h3>Tema si offline</h3>
            <p>Aplicatia este pregatita pentru PWA si mentine shell-ul disponibil chiar si fara conexiune.</p>
          </div>
        </div>
        <div class="button-row">
          <button type="button" class="secondary-button" data-action="toggle-theme">Comuta tema</button>
          <button type="button" class="ghost-button" data-action="reset-demo">Reseteaza datele</button>
        </div>
      </article>

      <article class="settings-card">
        <div class="section-heading">
          <div>
            <h3>Backup local automat</h3>
            <p>Fiecare salvare creeaza automat un snapshot local. Sunt pastrate ultimele ${backups.length} copii.</p>
          </div>
        </div>
        ${backups.length ? `<div class="backup-grid">
                ${backups.map(
      (backup) => `
                      <article class="backup-card">
                        <span class="meta-pill">
                          <span class="material-symbols-outlined" aria-hidden="true">schedule</span>
                          ${formatDate2(backup.createdAt)}
                        </span>
                        <h4>${backup.summary.locations} locatii, ${backup.summary.machines} aparate</h4>
                        <p>${backup.summary.products} produse salvate in snapshot.</p>
                        <span class="mono-line">snapshot_${backup.id.slice(0, 8)}.json</span>
                        <button
                          type="button"
                          class="secondary-button"
                          data-action="restore-backup"
                          data-backup-id="${backup.id}"
                        >
                          Restaureaza
                        </button>
                      </article>
                    `
    ).join("")}
              </div>` : renderEmptyState("Nu exista backup-uri", "Snapshot-urile locale vor aparea dupa prima salvare.", "cloud_off")}
      </article>
    </section>
  `;
  }

  // js/app.js
  var AppController = class {
    constructor() {
      this.state = loadState();
      this.route = this.getRouteFromHash();
      this.viewRoot = document.getElementById("viewRoot");
      this.modalRoot = document.getElementById("modalRoot");
      this.toastRoot = document.getElementById("toastRoot");
      this.fabButton = document.getElementById("fabButton");
      this.themeToggle = document.getElementById("themeToggle");
      this.quickExport = document.getElementById("quickExport");
      this.importInput = document.getElementById("importInput");
      this.gallery = createGalleryController();
      this.swipeStart = null;
    }
    init() {
      this.applyTheme(this.state.theme || "light");
      this.syncThemeIcon();
      this.bindGlobalEvents();
      this.renderSkeleton();
      window.setTimeout(() => {
        this.render();
        this.registerServiceWorker();
      }, 160);
    }
    bindGlobalEvents() {
      document.addEventListener("click", (event) => this.handleGlobalClick(event));
      document.addEventListener("input", (event) => this.handleInput(event));
      document.addEventListener("keydown", (event) => this.handleKeyboard(event));
      window.addEventListener("hashchange", () => this.handleHashChange());
      this.themeToggle.addEventListener("click", () => this.toggleTheme());
      this.quickExport.addEventListener("click", () => this.downloadExport());
      this.fabButton.addEventListener("click", () => this.handleFab());
      this.importInput.addEventListener("change", (event) => this.handleImportFile(event));
      const bottomNavButtons = document.querySelectorAll(".nav-item");
      bottomNavButtons.forEach((button) => {
        button.addEventListener("click", () => {
          this.navigate(button.dataset.route);
        });
      });
      this.viewRoot.addEventListener("pointerdown", (event) => {
        this.swipeStart = { x: event.clientX, y: event.clientY };
      });
      this.viewRoot.addEventListener("pointerup", (event) => {
        if (!this.swipeStart) {
          return;
        }
        const deltaX = event.clientX - this.swipeStart.x;
        const deltaY = Math.abs(event.clientY - this.swipeStart.y);
        this.swipeStart = null;
        if (deltaY < 60 && deltaX > 90 && this.route.name === "location") {
          this.navigate("locations");
        }
        if (deltaY < 60 && deltaX < -100 && this.route.name === "dashboard") {
          this.navigate("locations");
        }
        if (deltaY < 60 && deltaX > 100 && this.route.name === "settings") {
          this.navigate("locations");
        }
      });
    }
    handleGlobalClick(event) {
      const actionNode = event.target.closest("[data-action]");
      if (actionNode) {
        this.handleAction(actionNode.dataset, actionNode);
        return;
      }
      const routeJump = event.target.closest("[data-route-jump]");
      if (routeJump) {
        this.navigate(routeJump.dataset.routeJump);
        return;
      }
      if (event.target.closest(".modal-backdrop")) {
        this.closeModal();
      }
      const locationCard = event.target.closest(".list-card[data-location-id]");
      if (locationCard && !event.target.closest("button")) {
        this.navigate("location", locationCard.dataset.locationId);
        return;
      }
      const machineCard = event.target.closest(".machine-card[data-machine-id]");
      if (machineCard && !event.target.closest("button")) {
        this.navigate(
          "machine",
          machineCard.dataset.locationId,
          machineCard.dataset.machineId
        );
      }
    }
    handleInput(event) {
      if (event.target.id === "locationSearch") {
        this.state.preferences.locationSearch = event.target.value;
        this.persistState({ silent: true, skipBackup: true });
        this.renderCurrentView();
      }
      if (event.target.id === "themePreferenceToggle") {
        this.toggleTheme({ silentNotification: false });
      }
    }
    handleKeyboard(event) {
      if (event.key === "Escape") {
        this.closeModal();
      }
      if (event.key === "Enter") {
        const card = event.target.closest(".list-card[data-location-id]");
        if (card) {
          this.navigate("location", card.dataset.locationId);
          return;
        }
        const machineCard = event.target.closest(".machine-card[data-machine-id]");
        if (machineCard) {
          this.navigate(
            "machine",
            machineCard.dataset.locationId,
            machineCard.dataset.machineId
          );
        }
      }
    }
    handleFab() {
      if (this.route.name === "machine" && this.route.locationId && this.route.machineId) {
        openProductModal(this, this.route.locationId, this.route.machineId);
        return;
      }
      if (this.route.name === "location" && this.route.locationId) {
        openMachineModal(this, this.route.locationId);
        return;
      }
      if (this.route.name === "settings") {
        this.downloadExport();
        return;
      }
      openLocationModal(this);
    }
    handleAction(dataset) {
      const action = dataset.action;
      if (action === "close-modal") {
        this.closeModal();
      }
      if (action === "open-location-modal") {
        openLocationModal(this);
      }
      if (action === "open-location") {
        this.navigate("location", dataset.locationId);
      }
      if (action === "edit-location") {
        openLocationModal(this, dataset.locationId);
      }
      if (action === "delete-location") {
        this.confirmDelete(
          "Stergi aceasta locatie?",
          "Toate aparatele si produsele din locatie vor fi eliminate.",
          () => {
            this.removeLocation(dataset.locationId);
            this.notify("Locatia a fost stearsa.", "success");
            this.navigate("locations");
          }
        );
      }
      if (action === "back-to-locations") {
        this.navigate("locations");
      }
      if (action === "back-to-location") {
        this.navigate("location", dataset.locationId || this.route.locationId);
      }
      if (action === "open-machine-modal") {
        openMachineModal(this, dataset.locationId);
      }
      if (action === "edit-machine") {
        openMachineModal(this, dataset.locationId, dataset.machineId);
      }
      if (action === "delete-machine") {
        this.confirmDelete(
          "Stergi acest aparat?",
          "Numerotarea aparatelor din locatie va fi recalculata automat.",
          () => {
            this.removeMachine(dataset.locationId, dataset.machineId);
            this.notify("Aparatul a fost sters.", "success");
            this.navigate("location", dataset.locationId);
          }
        );
      }
      if (action === "set-machine-filter") {
        this.state.preferences.machineFilter = dataset.filter;
        this.persistState({ silent: true, skipBackup: true });
        this.renderCurrentView();
      }
      if (action === "open-product-modal") {
        openProductModal(this, dataset.locationId, dataset.machineId);
      }
      if (action === "edit-product") {
        openProductModal(this, dataset.locationId, dataset.machineId, dataset.productId);
      }
      if (action === "delete-product") {
        this.confirmDelete(
          "Stergi produsul?",
          "Actiunea elimina produsul din aparatul de snack-uri.",
          () => {
            this.removeProduct(dataset.locationId, dataset.machineId, dataset.productId);
            this.notify("Produsul a fost sters.", "success");
          }
        );
      }
      if (action === "view-machine-image" || action === "view-product-image") {
        this.gallery.open(dataset.image, dataset.imageAlt);
      }
      if (action === "toggle-theme") {
        this.toggleTheme();
      }
      if (action === "export-json") {
        this.downloadExport();
      }
      if (action === "import-json") {
        this.importInput.click();
      }
      if (action === "restore-backup") {
        this.confirmDelete(
          "Restaurezi acest backup?",
          "Datele curente vor fi inlocuite cu snapshot-ul selectat.",
          () => {
            const restored = restoreBackup(dataset.backupId);
            if (restored) {
              this.state = restored;
              this.applyTheme(this.state.theme);
              this.syncThemeIcon();
              this.render();
              this.notify("Backup restaurat.", "success");
            }
          }
        );
      }
      if (action === "reset-demo") {
        this.confirmDelete(
          "Resetezi toate datele?",
          "Aplicatia va reveni la o stare goala. Backup-urile existente raman disponibile.",
          () => {
            this.state = createDefaultState();
            this.persistState({ silent: true });
            this.render();
            this.notify("Datele au fost resetate.", "success");
          }
        );
      }
    }
    navigate(name, locationId = null, machineId = null) {
      this.route = { name, locationId, machineId };
      this.syncHashWithRoute();
      this.render();
    }
    handleHashChange() {
      const nextRoute = this.getRouteFromHash();
      if (nextRoute.name === this.route.name && nextRoute.locationId === this.route.locationId && nextRoute.machineId === this.route.machineId) {
        return;
      }
      this.route = nextRoute;
      this.render();
    }
    render() {
      this.renderCurrentView();
      this.renderFab();
      this.syncNavigation();
    }
    renderCurrentView() {
      if (this.route.name === "dashboard") {
        this.viewRoot.innerHTML = renderDashboard(this);
        return;
      }
      if (this.route.name === "locations") {
        this.viewRoot.innerHTML = renderLocationsPage(this);
        return;
      }
      if (this.route.name === "location") {
        this.viewRoot.innerHTML = renderLocationDetail(this, this.route.locationId);
        return;
      }
      if (this.route.name === "machine") {
        this.viewRoot.innerHTML = renderMachineDetail(
          this,
          this.route.locationId,
          this.route.machineId
        );
        return;
      }
      if (this.route.name === "settings") {
        this.viewRoot.innerHTML = renderSettingsPage(this);
      }
    }
    renderSkeleton() {
      this.viewRoot.innerHTML = `
      <div class="skeleton-stack" aria-hidden="true">
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
        <div class="skeleton-card"></div>
      </div>
    `;
    }
    renderFab() {
      if (this.route.name === "settings") {
        this.fabButton.classList.add("hidden");
        return;
      }
      this.fabButton.classList.remove("hidden");
      if (this.route.name === "location") {
        this.fabButton.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">add</span>';
        this.fabButton.setAttribute("aria-label", "Adauga aparat");
        return;
      }
      if (this.route.name === "machine") {
        const machine = this.findMachine(this.route.locationId, this.route.machineId);
        if (machine?.type === "snack") {
          this.fabButton.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">add</span>';
          this.fabButton.setAttribute("aria-label", "Adauga produs");
          return;
        }
        this.fabButton.classList.add("hidden");
        return;
      }
      this.fabButton.innerHTML = '<span class="material-symbols-outlined" aria-hidden="true">add</span>';
      this.fabButton.setAttribute("aria-label", "Adauga locatie");
    }
    syncNavigation() {
      const routeName = this.route.name === "location" || this.route.name === "machine" ? "locations" : this.route.name;
      document.querySelectorAll(".nav-item").forEach((button) => {
        button.classList.toggle("is-active", button.dataset.route === routeName);
      });
    }
    persistState(options = {}) {
      const { silent = false, skipBackup = false } = options;
      if (skipBackup) {
        this.state = saveStateWithoutBackup(this.state);
      } else {
        this.state = saveState(this.state);
      }
      if (!silent) {
        this.render();
      }
    }
    notify(message, tone = "success") {
      const toast = document.createElement("div");
      toast.className = `toast is-${tone}`;
      toast.textContent = message;
      this.toastRoot.appendChild(toast);
      window.setTimeout(() => {
        toast.remove();
      }, 3200);
    }
    openModal({
      title,
      description = "",
      body,
      submitText = "Salveaza",
      icon = "edit_square",
      onReady,
      onSubmit
    }) {
      this.modalRoot.classList.add("is-open");
      this.modalRoot.innerHTML = `
      <div class="modal-backdrop"></div>
      <div class="modal-sheet">
        <div class="modal-handle" aria-hidden="true"></div>
        <form class="modal-form">
          <div class="modal-header">
            <div class="modal-title-block">
              <span class="modal-icon material-symbols-outlined" aria-hidden="true">${icon}</span>
              <div>
              <h3>${title}</h3>
              ${description ? `<p>${description}</p>` : ""}
              </div>
            </div>
            <button type="button" class="icon-button" data-action="close-modal" aria-label="Inchide">
              <span class="material-symbols-outlined" aria-hidden="true">close</span>
            </button>
          </div>
          <div class="form-grid">${body}</div>
          <div class="modal-actions">
            <button type="button" class="ghost-button" data-action="close-modal">Anuleaza</button>
            <button type="submit" class="primary-button">${submitText}</button>
          </div>
        </form>
      </div>
    `;
      const form = this.modalRoot.querySelector("form");
      if (onReady) {
        onReady(form);
      }
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        const formData = new FormData(form);
        await onSubmit(formData, form);
        this.closeModal();
        this.render();
      });
    }
    closeModal() {
      this.modalRoot.classList.remove("is-open");
      this.modalRoot.innerHTML = "";
    }
    confirmDelete(title, description, onConfirm) {
      this.openModal({
        title,
        description,
        body: `<div class="empty-state"><p>${description}</p></div>`,
        submitText: "Confirma",
        onSubmit: async () => onConfirm()
      });
    }
    async readImageInput(input) {
      const file = input?.files?.[0];
      if (!file) {
        return "";
      }
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
    bindImagePreview(form, inputId, previewName) {
      const input = form.querySelector(`#${inputId}`);
      const preview = form.querySelector(`[data-preview-shell="${previewName}"]`);
      if (!input || !preview) {
        return;
      }
      input.addEventListener("change", async () => {
        const imageData = await this.readImageInput(input);
        if (!imageData) {
          return;
        }
        preview.innerHTML = `<img src="${imageData}" alt="Previzualizare imagine" loading="lazy" />`;
      });
    }
    addLocation(location) {
      this.state.locations.unshift(normalizeMachines({ ...location, machines: location.machines || [] }));
      this.persistState({ silent: true });
    }
    updateLocation(updatedLocation) {
      this.state.locations = this.state.locations.map(
        (location) => location.id === updatedLocation.id ? normalizeMachines({ ...location, ...updatedLocation }) : location
      );
      this.persistState({ silent: true });
    }
    removeLocation(locationId) {
      this.state.locations = this.state.locations.filter((location) => location.id !== locationId);
      this.persistState({ silent: true });
    }
    addMachine(locationId, machine) {
      this.state.locations = this.state.locations.map((location) => {
        if (location.id !== locationId) {
          return location;
        }
        const nextLocation = {
          ...location,
          machines: [...location.machines || [], machine]
        };
        return normalizeMachines(nextLocation);
      });
      this.persistState({ silent: true });
    }
    updateMachine(locationId, updatedMachine) {
      this.state.locations = this.state.locations.map((location) => {
        if (location.id !== locationId) {
          return location;
        }
        const nextLocation = {
          ...location,
          machines: (location.machines || []).map(
            (machine) => machine.id === updatedMachine.id ? { ...machine, ...updatedMachine } : machine
          )
        };
        return normalizeMachines(nextLocation);
      });
      this.persistState({ silent: true });
    }
    removeMachine(locationId, machineId) {
      this.state.locations = this.state.locations.map((location) => {
        if (location.id !== locationId) {
          return location;
        }
        const nextLocation = {
          ...location,
          machines: (location.machines || []).filter((machine) => machine.id !== machineId)
        };
        return normalizeMachines(nextLocation);
      });
      this.persistState({ silent: true });
      this.render();
    }
    addProduct(locationId, machineId, product) {
      this.mutateMachine(locationId, machineId, (machine) => ({
        ...machine,
        products: [...machine.products || [], product]
      }));
    }
    updateProduct(locationId, machineId, product) {
      this.mutateMachine(locationId, machineId, (machine) => ({
        ...machine,
        products: (machine.products || []).map(
          (item) => item.id === product.id ? { ...item, ...product } : item
        )
      }));
    }
    removeProduct(locationId, machineId, productId) {
      this.mutateMachine(locationId, machineId, (machine) => ({
        ...machine,
        products: (machine.products || []).filter((product) => product.id !== productId)
      }));
    }
    mutateMachine(locationId, machineId, updater) {
      this.state.locations = this.state.locations.map((location) => {
        if (location.id !== locationId) {
          return location;
        }
        const nextLocation = {
          ...location,
          machines: (location.machines || []).map(
            (machine) => machine.id === machineId ? updater(machine) : machine
          )
        };
        return normalizeMachines(nextLocation);
      });
      this.persistState({ silent: true });
      this.render();
    }
    getLocation(locationId) {
      return this.state.locations.find((location) => location.id === locationId) || null;
    }
    findMachine(locationId, machineId) {
      return this.getLocation(locationId)?.machines?.find((machine) => machine.id === machineId) || null;
    }
    getBackups() {
      return getBackups();
    }
    escapeAttribute(value) {
      return String(value || "").replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
    }
    escapeHTML(value) {
      return this.escapeAttribute(value).replaceAll("'", "&#39;");
    }
    safeUrl(value) {
      if (!value) {
        return "";
      }
      try {
        const parsed = new URL(value);
        if (parsed.protocol === "http:" || parsed.protocol === "https:") {
          return parsed.toString();
        }
      } catch (error) {
        return "";
      }
      return "";
    }
    toggleTheme(options = {}) {
      const { silentNotification = false } = options;
      this.state.theme = this.state.theme === "dark" ? "light" : "dark";
      this.applyTheme(this.state.theme);
      const input = document.getElementById("themePreferenceToggle");
      if (input) {
        input.checked = this.state.theme === "dark";
        input.setAttribute("aria-checked", this.state.theme === "dark" ? "true" : "false");
      }
      this.persistState({ silent: true, skipBackup: true });
      this.syncThemeIcon();
      this.render();
      if (!silentNotification) {
        this.notify(`Tema ${this.state.theme === "dark" ? "dark" : "light"} este activa.`, "success");
      }
    }
    downloadExport() {
      const blob = new Blob([exportState(this.state)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `aparate-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      this.notify("Export pregatit.", "success");
    }
    async handleImportFile(event) {
      const file = event.target.files?.[0];
      if (!file) {
        return;
      }
      const rawJson = await file.text();
      try {
        this.state = importState(rawJson);
        this.applyTheme(this.state.theme);
        this.syncThemeIcon();
        this.render();
        this.notify("Datele au fost importate.", "success");
      } catch (error) {
        this.notify(error.message || "Importul a esuat.", "danger");
      }
      event.target.value = "";
    }
    syncThemeIcon() {
      const icon = this.themeToggle.querySelector(".material-symbols-outlined");
      if (!icon) {
        return;
      }
      icon.textContent = this.state.theme === "dark" ? "light_mode" : "dark_mode";
    }
    applyTheme(theme) {
      const nextTheme = theme === "dark" ? "dark" : "light";
      document.body.dataset.theme = nextTheme;
      document.documentElement.style.colorScheme = nextTheme;
      const themeColorMeta = document.querySelector('meta[name="theme-color"]');
      if (themeColorMeta) {
        themeColorMeta.setAttribute(
          "content",
          nextTheme === "dark" ? "#101111" : "#fbf9f9"
        );
      }
    }
    getRouteFromHash() {
      const hash = window.location.hash.replace(/^#/, "").trim();
      if (!hash) {
        return { name: "dashboard", locationId: null, machineId: null };
      }
      if (hash === "dashboard" || hash === "locations" || hash === "settings") {
        return { name: hash, locationId: null, machineId: null };
      }
      if (hash.startsWith("machine/")) {
        const [, locationId, machineId] = hash.split("/");
        return {
          name: "machine",
          locationId: locationId || null,
          machineId: machineId || null
        };
      }
      if (hash.startsWith("location/")) {
        return {
          name: "location",
          locationId: hash.slice("location/".length) || null,
          machineId: null
        };
      }
      return { name: "dashboard", locationId: null, machineId: null };
    }
    syncHashWithRoute() {
      const nextHash = this.route.name === "machine" && this.route.locationId && this.route.machineId ? `machine/${this.route.locationId}/${this.route.machineId}` : this.route.name === "location" && this.route.locationId ? `location/${this.route.locationId}` : this.route.name;
      if (window.location.hash.replace(/^#/, "") === nextHash) {
        return;
      }
      window.location.hash = nextHash;
    }
    registerServiceWorker() {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("./sw.js").catch((error) => {
          console.warn("Service Worker indisponibil.", error);
        });
      }
    }
  };
  var app = new AppController();
  document.addEventListener("DOMContentLoaded", () => {
    app.init();
  });
})();
