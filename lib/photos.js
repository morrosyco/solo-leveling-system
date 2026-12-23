// Progress photos live in IndexedDB (on this device only), not in localStorage.
const DB = "sls-photos";
const ST = "photos";

function open() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: "id" });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export async function listPhotos() {
  const db = await open();
  return new Promise((res, rej) => {
    const q = db.transaction(ST).objectStore(ST).getAll();
    q.onsuccess = () => res(q.result.sort((a, b) => a.t - b.t));
    q.onerror = () => rej(q.error);
  });
}

export async function addPhoto(p) {
  const db = await open();
  return new Promise((res, rej) => {
    const q = db.transaction(ST, "readwrite").objectStore(ST).put(p);
    q.onsuccess = () => res();
    q.onerror = () => rej(q.error);
  });
}

export async function deletePhoto(id) {
  const db = await open();
  return new Promise((res, rej) => {
    const q = db.transaction(ST, "readwrite").objectStore(ST).delete(id);
    q.onsuccess = () => res();
    q.onerror = () => rej(q.error);
  });
}

export function resizeImage(file, max = 720) {
  return new Promise((res, rej) => {
    const rd = new FileReader();
    rd.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k);
        c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = rej;
      img.src = rd.result;
    };
    rd.onerror = rej;
    rd.readAsDataURL(file);
  });
}
