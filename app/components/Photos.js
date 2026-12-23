"use client";

import { useEffect, useState } from "react";
import { Win } from "./ui";
import { listPhotos, addPhoto, deletePhoto, resizeImage } from "../../lib/photos";

export function PhotosPanel({ weight, today, onNotify }) {
  const [list, setList] = useState([]);
  const [busy, setBusy] = useState(false);
  const [a, setA] = useState(null);
  const [b, setB] = useState(null);

  const load = () => listPhotos().then(setList).catch(() => {});
  useEffect(() => { load(); }, []);

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setBusy(true);
    try {
      const img = await resizeImage(f);
      await addPhoto({ id: Date.now().toString(36), t: Date.now(), day: today, kg: weight, img });
      await load();
      onNotify("PROGRESS PHOTO SAVED.");
    } catch (err) {
      onNotify("PHOTO SAVE FAILED.", "warn");
    }
    setBusy(false);
  }

  async function del(id) {
    if (!window.confirm("Delete this photo?")) return;
    await deletePhoto(id);
    if (a === id) setA(null);
    if (b === id) setB(null);
    load();
  }

  const before = list.find((p) => p.id === a) || list[0];
  const after = list.find((p) => p.id === b) || list[list.length - 1];

  return (
    <Win title="PROGRESS PHOTOS" delay={200}>
      <div className="muted small" style={{ marginBottom: 10 }}>PHOTOS STAY ON THIS DEVICE ONLY. THEY ARE NOT INCLUDED IN SAVE FILES.</div>
      <label className="btn" style={{ textAlign: "center", cursor: "pointer" }}>
        {busy ? "SAVING..." : "Add Photo"}
        <input type="file" accept="image/*" hidden onChange={onFile} />
      </label>
      {list.length >= 2 && before && after && (
        <div className="compare mt">
          <div><div>BEFORE · {before.day}{before.kg ? ` · ${before.kg}KG` : ""}</div><img src={before.img} alt="before" /></div>
          <div><div>AFTER · {after.day}{after.kg ? ` · ${after.kg}KG` : ""}</div><img src={after.img} alt="after" /></div>
        </div>
      )}
      <div className="photogrid">
        {list.map((p) => (
          <div key={p.id} className="photo">
            <img src={p.img} alt={p.day} />
            <div className="cap">{p.day}</div>
            <div className="mini">
              <button onClick={() => setA(p.id)}>BEFORE</button>
              <button onClick={() => setB(p.id)}>AFTER</button>
              <button onClick={() => del(p.id)}>DEL</button>
            </div>
          </div>
        ))}
      </div>
    </Win>
  );
}
