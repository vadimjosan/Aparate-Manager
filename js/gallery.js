export function createGalleryController() {
  const viewer = document.getElementById("galleryViewer");
  const image = document.getElementById("galleryImage");
  const stage = document.getElementById("galleryStage");

  const state = {
    isOpen: false,
    scale: 1,
    rotation: 0,
    translateX: 0,
    translateY: 0,
    pointers: new Map(),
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
