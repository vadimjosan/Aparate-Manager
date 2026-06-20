import {
  createDefaultState,
  exportState,
  getBackups,
  importState,
  loadState,
  restoreBackup,
  saveState,
  saveStateWithoutBackup
} from "./storage.js";
import { createGalleryController } from "./gallery.js";
import { normalizeMachines, openMachineModal, renderMachineDetail } from "./machines.js";
import { openLocationModal, renderDashboard, renderLocationDetail, renderLocationsPage, renderSettingsPage } from "./locations.js";
import { openProductModal } from "./products.js";

class AppController {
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
    if (
      this.route.name === "machine" &&
      this.route.locationId &&
      this.route.machineId
    ) {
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
    if (
      nextRoute.name === this.route.name &&
      nextRoute.locationId === this.route.locationId &&
      nextRoute.machineId === this.route.machineId
    ) {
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
      this.fabButton.innerHTML =
        '<span class="material-symbols-outlined" aria-hidden="true">add</span>';
      this.fabButton.setAttribute("aria-label", "Adauga aparat");
      return;
    }

    if (this.route.name === "machine") {
      const machine = this.findMachine(this.route.locationId, this.route.machineId);
      if (machine?.type === "snack") {
        this.fabButton.innerHTML =
          '<span class="material-symbols-outlined" aria-hidden="true">add</span>';
        this.fabButton.setAttribute("aria-label", "Adauga produs");
        return;
      }

      this.fabButton.classList.add("hidden");
      return;
    }

    this.fabButton.innerHTML =
      '<span class="material-symbols-outlined" aria-hidden="true">add</span>';
    this.fabButton.setAttribute("aria-label", "Adauga locatie");
  }

  syncNavigation() {
    const routeName =
      this.route.name === "location" || this.route.name === "machine"
        ? "locations"
        : this.route.name;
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
    this.state.locations = this.state.locations.map((location) =>
      location.id === updatedLocation.id
        ? normalizeMachines({ ...location, ...updatedLocation })
        : location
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
        machines: [...(location.machines || []), machine]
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
        machines: (location.machines || []).map((machine) =>
          machine.id === updatedMachine.id ? { ...machine, ...updatedMachine } : machine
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
      products: [...(machine.products || []), product]
    }));
  }

  updateProduct(locationId, machineId, product) {
    this.mutateMachine(locationId, machineId, (machine) => ({
      ...machine,
      products: (machine.products || []).map((item) =>
        item.id === product.id ? { ...item, ...product } : item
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
        machines: (location.machines || []).map((machine) =>
          machine.id === machineId ? updater(machine) : machine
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
    return String(value || "")
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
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
    link.download = `aparate-backup-${new Date().toISOString().slice(0, 10)}.json`;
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
    const nextHash =
      this.route.name === "machine" && this.route.locationId && this.route.machineId
        ? `machine/${this.route.locationId}/${this.route.machineId}`
        : this.route.name === "location" && this.route.locationId
        ? `location/${this.route.locationId}`
        : this.route.name;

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
}

const app = new AppController();

document.addEventListener("DOMContentLoaded", () => {
  app.init();
});
