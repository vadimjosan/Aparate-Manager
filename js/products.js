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

export function openProductModal(app, locationId, machineId, productId = null) {
  const machine = app.findMachine(locationId, machineId);
  const product = machine?.products?.find((item) => item.id === productId) || null;

  app.openModal({
    title: product ? "Editeaza produs" : "Adauga produs",
    description: "Completeaza codul, denumirea, pretul si fotografia produsului.",
    icon: "inventory_2",
    body: `
      <div class="field-group">
        <label for="productSlot">Cod produs</label>
        <input id="productSlot" name="slotNumber" type="text" inputmode="text" required maxlength="12" placeholder="Ex: A32" value="${app.escapeAttribute(product?.slotNumber || "")}" />
      </div>
      <div class="field-group">
        <label for="productName">Denumire produs</label>
        <input id="productName" name="name" type="text" required maxlength="80" value="${app.escapeAttribute(product?.name || "")}" />
      </div>
      <div class="field-group">
        <label for="productPrice">Pret</label>
        <input id="productPrice" name="price" type="number" step="0.01" min="0" required value="${app.escapeAttribute(product?.price || "")}" />
      </div>
      <div class="field-group image-input-shell">
        <label for="productImageFile">Poza produs</label>
        <input id="productImageFile" name="imageFile" type="file" accept="image/*" />
        <div class="image-preview" data-preview-shell="product">
          ${
            product?.image
              ? `<img src="${product.image}" alt="${app.escapeAttribute(product.name)}" loading="lazy" />`
              : `<span class="helper-text">Previzualizarea imaginii apare aici.</span>`
          }
        </div>
        <p class="helper-text">Imaginea este salvata local pentru acces offline.</p>
      </div>
    `,
    submitText: product ? "Salveaza produsul" : "Adauga produs",
    onReady: (form) => app.bindImagePreview(form, "productImageFile", "product"),
    onSubmit: async (formData, form) => {
      const imageData = await app.readImageInput(form.querySelector("#productImageFile"));

      const payload = {
        id: product?.id || crypto.randomUUID(),
        slotNumber: formData.get("slotNumber").trim().toUpperCase(),
        name: formData.get("name").trim(),
        price: Number(formData.get("price")),
        image: imageData || product?.image || "",
        createdAt: product?.createdAt || new Date().toISOString()
      };

      if (product) {
        app.updateProduct(locationId, machineId, payload);
        app.notify("Produs actualizat.", "success");
      } else {
        app.addProduct(locationId, machineId, payload);
        app.notify("Produs adaugat.", "success");
      }
    }
  });
}

export function renderProductsSection(app, locationId, machine) {
  const products = [...(machine.products || [])].sort(compareProductCodes);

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
      ${
        products.length
          ? `<div class="products-compact-list">
              ${products
                .map(
                  (product) => `
                    <article class="product-row">
                      <div class="product-row-main">
                        <span class="product-code">${app.escapeHTML(product.slotNumber)}</span>
                        <span class="product-inline-separator" aria-hidden="true">|</span>
                        <span class="product-price-inline">${formatMoney(product.price)}</span>
                        <span class="product-inline-separator" aria-hidden="true">|</span>
                        <span class="product-name-inline">${app.escapeHTML(product.name)}</span>
                      </div>
                      <div class="product-row-actions">
                        ${
                          product.image
                            ? renderIconButton(
                                "view-product-image",
                                "visibility",
                                "Vezi imaginea produsului",
                                `data-image="${product.image}" data-image-alt="${app.escapeAttribute(product.name)}"`
                              )
                            : ""
                        }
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
                )
                .join("")}
            </div>`
          : `<div class="empty-state">
              <div class="empty-state-icon">
                <span class="material-symbols-outlined" aria-hidden="true">inventory_2</span>
              </div>
              <h4>Nu exista produse</h4>
              <p>Adauga primul produs pentru a completa aparatul de snack-uri.</p>
            </div>`
      }
    </section>
  `;
}
