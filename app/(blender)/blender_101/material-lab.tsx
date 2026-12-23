"use client";
import { useState } from "react";
import Sprite from "./sprite";

const describe = (metallic: number, roughness: number) => {
  if (metallic) return roughness === 0 ? "Толь мэт металл" : roughness < 0.6 ? "Өнгөлсөн металл" : "Бүдэг, элэгдсэн металл";
  return roughness === 0 ? "Лакадсан хуванцар" : roughness < 0.6 ? "Энгийн хуванцар" : "Резин, шавар, шохой";
};

export default function MaterialLab() {
  const [level, setLevel] = useState(2);
  const [metallic, setMetallic] = useState(0);
  const roughness = level / 4;
  return (
    <div className="steps lab">
      <Sprite src="/assets/blender_101/node-lab.webp" columns={5} column={level} rows={2} row={metallic} label={`Metallic ${metallic}, Roughness ${roughness} бөмбөг`} />
      <div>
        <p className="lab-name" role="status">{describe(metallic, roughness)}</p>
        <label>
          <span>Roughness <output>{roughness}</output></span>
          <input type="range" min="0" max="4" step="1" value={level} aria-valuetext={String(roughness)} onChange={(event) => setLevel(Number(event.target.value))} />
        </label>
        <fieldset>
          <legend>Metallic</legend>
          {[0, 1].map((value) => (
            <label key={value}>
              <input type="radio" name="lab-metallic" checked={metallic === value} onChange={() => setMetallic(value)} />
              {value} {value ? "(металл)" : "(металл биш)"}
            </label>
          ))}
        </fieldset>
        <p>Base Color хоёуланд нь адилхан улбар шар. Металл биш үед бие нь өнгөтэй, гялбаа нь цагаан. Металл үед гялбаа, тусгал нь өөрөө өнгөтэй болно.</p>
      </div>
    </div>
  );
}
