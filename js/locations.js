import { renderMachinesSection } from "./machines.js";

function formatDate(dateValue) {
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

export function openLocationModal(app, locationId = null) {
  const location = locationId ? app.getLocation(locationId) : null;

  app.openModal({
    title: location ? "Editeaza locatia" : "Adauga locatie",
    description: "Completeaza detaliile locatiei si linkul Google Maps pentru acces rapid.",
    icon: "location_on",
    body: `
      <div class="field-group">
        <label for="locationName">Nume locatie</label>
        <input id="locationName" name="name" type="text" required maxlength="80" value="${app.escapeAttribute(location?.name || "")}" />
      </div>
      <div class="field-group">
        <label for="locationAddress">Adresa completa</label>
        <textarea id="locationAddress" name="address" required>${app.escapeHTML(location?.address || "")}</textarea>
      </div>
      <div class="field-group">
        <label for="locationMaps">Link Google Maps</label>
        <input id="locationMaps" name="mapsLink" type="url" placeholder="https://maps.google.com/..." value="${app.escapeAttribute(location?.mapsLink || "")}" />
      </div>
    `,
    submitText: location ? "Salveaza locatia" : "Adauga locatia",
    onSubmit: async (formData) => {
      const payload = {
        id: location?.id || crypto.randomUUID(),
        name: formData.get("name").trim(),
        address: formData.get("address").trim(),
        mapsLink: formData.get("mapsLink").trim(),
        createdAt: location?.createdAt || new Date().toISOString(),
        machines: location?.machines || []
      };

      if (location) {
        app.updateLocation(payload);
        app.notify("Locatia a fost actualizata.", "success");
      } else {
        app.addLocation(payload);
        app.notify("Locatie adaugata.", "success");
      }
    }
  });
}

export function renderDashboard(app) {
  const locations = app.state.locations;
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
      ${
        latestLocations.length
          ? `<div class="locations-grid">
              ${latestLocations
                .slice(0, 4)
                .map((location) => renderLocationCard(app, location))
                .join("")}
            </div>`
          : renderEmptyState(
              "Incepe cu prima locatie",
              "Adauga o locatie pentru a vedea statistici si aparatele conectate.",
              "add_business"
            )
      }
    </section>
  `;
}

function renderLocationCard(app, location) {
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
      aria-label="Deschide locatia ${app.escapeAttribute(location.name)}"
      data-swipe-card="location"
    >
      <div class="card-title-row">
        <div>
          <h3>${app.escapeHTML(location.name)}</h3>
          <p class="address-line">
            <span class="material-symbols-outlined" aria-hidden="true">location_on</span>
            ${app.escapeHTML(location.address)}
          </p>
        </div>
        <div class="detail-actions">
          <span class="${statusClass}" aria-hidden="true"></span>
        </div>
      </div>
      <div class="toolbar-actions">
        <span class="tiny-pill">${statusLabel}</span>
        <span class="tiny-pill">${formatDate(location.createdAt)}</span>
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

export function renderLocationsPage(app) {
  const search = app.state.preferences.locationSearch.toLowerCase().trim();
  const locations = app.state.locations.filter((location) => {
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
        value="${app.escapeAttribute(app.state.preferences.locationSearch)}"
      />
    </label>

    <div class="chip-group" aria-label="Filtre rapide">
      <button type="button" class="chip is-active">All</button>
      <button type="button" class="chip">Recent</button>
      <button type="button" class="chip">High Traffic</button>
      <button type="button" class="chip">Needs Service</button>
    </div>

    ${
      locations.length
        ? `<div class="locations-grid">${locations.map((location) => renderLocationCard(app, location)).join("")}</div>`
        : renderEmptyState(
            "Nicio locatie gasita",
            "Verifica termenul cautat sau adauga o locatie noua.",
            "explore_off"
          )
    }
  `;
}

export function renderLocationDetail(app, locationId) {
  const location = app.getLocation(locationId);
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
        <h2>${app.escapeHTML(location.name)}</h2>
        <p>${app.escapeHTML(location.address)}</p>
      </div>
      <div class="inline-actions">
        ${renderHeaderIconButton("back-to-locations", "arrow_back", "Inapoi")}
        ${renderHeaderIconButton("edit-location", "edit", "Editeaza locatia", `data-location-id="${location.id}"`)}
        ${renderHeaderIconButton("delete-location", "delete", "Sterge locatia", `data-location-id="${location.id}"`)}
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
          ${
            app.safeUrl(location.mapsLink)
              ? `<a class="map-link-button" href="${app.safeUrl(location.mapsLink)}" target="_blank" rel="noreferrer">
                  <span class="material-symbols-outlined" aria-hidden="true">map</span>
                  <span>Deschide in Google Maps</span>
                </a>`
              : ""
          }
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
            title="Previzualizare harta pentru ${app.escapeAttribute(location.name)}"
            loading="lazy"
            referrerpolicy="no-referrer-when-downgrade"
            src="${buildMapsEmbed(location)}"
          ></iframe>
        </div>
      </article>
    </section>

    ${renderMachinesSection(app, location)}
  `;
}

export function renderSettingsPage(app) {
  const backups = app.getBackups();
  const isDarkTheme = app.state.theme === "dark";
  const themeStateLabel = isDarkTheme ? "Dark activa" : "Light activa";
  const themeStateText = isDarkTheme
    ? "Tema activa acum este dark mode."
    : "Tema activa acum este light mode.";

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
            <p>Management local • ID: ${String((app.state.meta?.createdAt || "").slice(0, 10) || "0000").replaceAll("-", "")}</p>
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
                ${app.state.theme === "dark" ? "checked" : ""}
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
              <div class="data-line">${formatCompactDate(app.state.meta?.updatedAt || new Date().toISOString())}</div>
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
        ${
          backups.length
            ? `<div class="backup-grid">
                ${backups
                  .map(
                    (backup) => `
                      <article class="backup-card">
                        <span class="meta-pill">
                          <span class="material-symbols-outlined" aria-hidden="true">schedule</span>
                          ${formatDate(backup.createdAt)}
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
                  )
                  .join("")}
              </div>`
            : renderEmptyState("Nu exista backup-uri", "Snapshot-urile locale vor aparea dupa prima salvare.", "cloud_off")
        }
      </article>
    </section>
  `;
}
