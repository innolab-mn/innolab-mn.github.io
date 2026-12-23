import type { Model } from "./step-models";
import type { Camera } from "./viewport-scene";

// Дүрсүүдийг Blender 5.3 дээр энэ алхмуудаар хийж, modifier-meshes.json, deform-meshes.json руу гаргасан.
export const make = (name: string, model: Omit<Model, "steps">, texts: string[], last?: Camera) => (): Model => ({
  ...model,
  steps: texts.map((text, i) => ({ text, baked: `${name}-${i + 1}`, camera: i === texts.length - 1 ? last : undefined })),
});

export const modifierModels = {
  "array-steps": make("array", { label: "Array modifier-ийн алхмууд", camera: { yaw: -0.6, pitch: 0.5, distance: 11.5, target: [0.6, 1.8, 0.3] } }, [
    "Шоогоо устгаад [[Shift + A]], **Mesh > Cube**, самбарт **Size** 1. Дараа нь [[S]], [[X]], [[2]], [[Enter]], тэгээд [[S]], [[Z]], [[0.2]], [[Enter]]. [[Ctrl + A]] дараад **Scale** сонго. Нэг гишгүүр бэлэн.",
    "**Add Modifier > Generate > Array**. Гишгүүр гурав болж зэрэгцэнэ.",
    "**Offset**-ийн X-ийг 0, Y-г 1, Z-г 1 болго. Хувь бүр нэг гишгүүрийн хэмжээгээр хойшоо, дээшээ шилжинэ.",
    "**Count**-ыг 8 болго. Шат бэлэн.",
    "**Shape**-ийг **Circle** болгоод **Count** 12, **Radius** 3 гэж өг. Гишгүүрүүд тойрч байрлана.",
  ], { yaw: -0.6, pitch: 0.7, distance: 12, target: [0, 0, 0] }),
  "mirror-steps": make("mirror", { label: "Mirror modifier-ийн алхмууд", camera: { yaw: -1.1, pitch: 0.55, distance: 10, target: [0, -0.9, 0] } }, [
    "Шинэ файл нээгээд бэлэн байгаа шоогоо сонго.",
    "**Add Modifier > Generate > Mirror**. **Axis** нь X хэвээр. **Bisect**-ийн X болон **Clipping**-ийг асаа. Шооны зүүн тал одоо баруун талынхаа толин тусгал боллоо.",
    "[[Numpad 1]], [[Tab]], [[3]] дар. Шоогоо бага зэрэг эргүүлж **баруун** гадаргууг нь сонгоод [[E]], [[2]], [[Enter]], дараа нь [[S]], [[0.4]], [[Enter]]. Хоёр далавч зэрэг ургана.",
    "**Урд** гадаргууг сонгоод [[E]], [[3]], [[Enter]], дараа нь [[S]], [[0.3]], [[Enter]]. Хошуу нь гарлаа.",
    "**Ард** гадаргууг сонгоод [[E]], [[1]], [[Enter]], дараа нь [[S]], [[0.7]], [[Enter]]. Хөдөлгүүрийн хэсэг.",
    "[[Tab]] дарж гараад [[S]], [[Z]], [[0.4]], [[Enter]]. Сансрын хөлөг бэлэн.",
  ]),
  "bevel-steps": make("bevel", { label: "Bevel modifier-ийн алхмууд", camera: { yaw: -1.05, pitch: 0.5, distance: 5.6, target: [0, 0, 0] } }, [
    "Шинэ файл нээгээд бэлэн байгаа шоогоо сонго. Ирмэг бүр нь хурц байна.",
    "**Add Modifier > Generate > Bevel**. **Width** нь 0.1 тул ирмэг бүр бага зэрэг налуу болно.",
    "**Width**-ийг 0.3 болго. Налуу хэсэг өргөснө.",
    "**Segments**-ийг 5 болго. Налуу нь олон хуваагдаж, ирмэг дугуйрна.",
  ]),
  "solidify-steps": make("solidify", { label: "Solidify modifier-ийн алхмууд", camera: { yaw: -1.1, pitch: 0.6, distance: 4.6, target: [0, 0, -0.35] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > UV Sphere**.",
    "[[Numpad 1]], [[Tab]], [[1]], [[Alt + Z]], [[Alt + A]] дар. [[B]] дараад голын эгнээнээс **дээшхи** бүх цэгийг хулганаар хүрээлж сонго. [[X]], **Vertices**. Хагас бөмбөрцөг үлдэнэ.",
    "[[Alt + Z]], [[Tab]] дарж гар. **Add Modifier > Generate > Solidify**. Зузаан нь 0.01 тул бараг мэдэгдэхгүй.",
    "**Thickness**-ийг 0.15 болго. Ханатай аяга боллоо.",
    "**Offset**-ийг 1 болго. Зузаан нь одоо гадагшаа нэмэгдэнэ. -1 бол дотогшоо, 0 бол хоёр тийш тэнцүү.",
  ]),
  "boolean-steps": make("boolean", { label: "Boolean modifier-ийн алхмууд", camera: { yaw: -1.05, pitch: 0.62, distance: 7.4, target: [0, 0, 0] } }, [
    "Шинэ файл нээж, шоог нь үлдээ. [[Shift + A]], **Mesh > Cylinder**, самбарт **Radius** 0.6, **Depth** 3. Цилиндр шоог нэвт гарна.",
    "**Шоогоо** сонго. **Add Modifier > Generate > Boolean**. **Object** талбарын дусаагуур дээр дараад цилиндрээ заа. Цилиндр нүхээ бөглөж байгаа тул юу ч өөрчлөгдөөгүй мэт харагдана.",
    "Цилиндрээ сонгоод [[H]] дарж нуу. Нүх ил гарлаа. Энэ бол **Difference**.",
    "Outliner дээрээс шоогоо сонгоод **Union** дар. Хоёр дүрс нэг болно.",
    "**Intersect** дар. Зөвхөн давхацсан хэсэг нь үлдэнэ.",
  ]),
  "wireframe-steps": make("wireframe", { label: "Wireframe modifier-ийн алхмууд", camera: { yaw: -1.1, pitch: 0.3, distance: 5, target: [0, 0, 0] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > Ico Sphere**.",
    "**Add Modifier > Generate > Wireframe**. Гадаргуу алга болж, ирмэг бүр нимгэн саваа болно.",
    "**Thickness**-ийг 0.08 болго. Саваанууд бүдүүрнэ. Дэнлүү, тор, бөмбөлөг дээврийн араг яс ингэж гарна.",
    "**Replace Original**-ийг унтраа. Анхны гадаргуу буцаж ирээд, саваа нь дээр нь үлдэнэ.",
  ]),
  "screw-steps": make("screw", { label: "Screw modifier-ийн алхмууд", camera: { yaw: -1.1, pitch: 0.35, distance: 5.4, target: [0, 0, 0.2] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > Circle**, самбарт **Vertices** 12, **Radius** 0.2. [[Tab]] дараад [[R]], [[X]], [[90]], [[Enter]], дараа нь [[G]], [[X]], [[1]], [[Enter]], [[Tab]]. Төвөөс зайтай, босоо жижиг цагираг.",
    "**Add Modifier > Generate > Screw**. Цагираг төвөө бүтэн тойрч, боов хэлбэртэй болно.",
    "**Screw**-г 0.6 болго. Нэг тойрохдоо 0.6 метр өгсөнө.",
    "**Iterations**-ийг 5 болго. Пүрш бэлэн.",
  ], { yaw: -1.1, pitch: 0.3, distance: 8, target: [0, 0, 1.5] }),
  "remesh-steps": make("remesh", { label: "Remesh modifier-ийн алхмууд", stats: true, camera: { yaw: -1.1, pitch: 0.25, distance: 6.4, target: [0, 0, 0.85] } }, [
    "Шинэ файл нээгээд шоог устга. UV Sphere гурвыг нэм: **Radius** 1; **Radius** 0.7, [[G]], [[Z]], [[1.3]], [[Enter]]; **Radius** 0.5, [[G]], [[Z]], [[2.2]], [[Enter]]. [[Shift]] дарж гурвууланг нь сонгоод [[Ctrl + J]]. Цасан хүн.",
    "**Add Modifier > Generate > Remesh**. **Voxel Size** 0.1. Гурван бөмбөрцөг нэг битүү гадаргуу болно.",
    "**Voxel Size**-ийг 0.25 болго. Нүд томорч, хэлбэр бүдүүрнэ.",
    "**Mode**-ийг **Blocks** болго. Шоогоор угсарсан мэт болно.",
  ]),
  "decimate-steps": make("decimate", { label: "Decimate modifier-ийн алхмууд", stats: true, camera: { yaw: -1.2, pitch: 0.2, distance: 4.2, target: [0, 0, 0] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > Monkey**, дараа нь [[Ctrl + 1]]. Нягт тортой сармагчин гарна.",
    "**Add Modifier > Generate > Decimate**. **Ratio**-г 0.5 болго. Гадаргуу цөөрсөн ч хэлбэр нь бараг хэвээр.",
    "**Ratio**-г 0.1 болго. Low poly загвар.",
    "**Ratio**-г 0.03 болго. Хэт цөөрөхөд хэлбэр нь эвдэрнэ.",
  ]),
  "subdivision-steps": make("subdivision", { label: "Subdivision Surface modifier-ийн алхмууд", stats: true, camera: { yaw: -1.1, pitch: 0.3, distance: 6.6, target: [0, 0, 0.8] } }, [
    "Шинэ файл нээгээд бэлэн байгаа шоогоо сонго. 6 гадаргуутай.",
    "**Add Modifier > Generate > Subdivision Surface**. Гадаргуу бүр дөрөв хуваагдаж, шоо дугуйрна.",
    "**Levels Viewport**-ыг 3 болго. Бараг бөмбөрцөг болсон ч та 6 гадаргуутай шоогоо л засаж байгаа.",
    "[[Tab]], [[3]] дараад **дээд** гадаргууг сонго. [[E]], [[1]], [[Enter]], дараа нь [[S]], [[0.4]], [[Enter]]. Мөр нь гарлаа.",
    "Дахин [[E]], [[1]], [[Enter]]. Хүзүү нь сунаж, лонх шиг болно.",
    "**Доод** гадаргууг сонгоод [[Shift + E]], [[1]], [[Enter]]. Ёроолын ирмэг хурц болж, лонх тогтож зогсоно. [[Tab]] дарж гар.",
  ]),
  "tower-steps": make("tower", { label: "Цамхаг хийх алхмууд", camera: { yaw: -1.2, pitch: 0.42, distance: 7.2, target: [0, 0, 1.55] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > Cylinder**, самбарт **Vertices** 32, **Radius** 1, **Depth** 3, **Cap Fill Type** нь **Nothing**. Дараа нь [[G]], [[Z]], [[1.5]], [[Enter]]. Таггүй хоолой гарна.",
    "**Solidify** нэмээд **Thickness** 0.2. Цамхаг ханатай боллоо.",
    "[[Shift + A]], **Mesh > Cube**, **Size** 1. [[S]], [[X]], [[0.6]], [[Enter]]. [[S]], [[Z]], [[1.4]], [[Enter]]. [[G]], [[Y]], [[-1]], [[Enter]]. [[G]], [[Z]], [[0.6]], [[Enter]]. Энэ бол хаалганы хэлбэр.",
    "Цамхгаа сонгоод **Boolean** нэм. **Object**-д саяын шоог заагаад, шоогоо сонгож [[H]] дар. Хаалга нээгдлээ.",
    "[[Shift + A]], **Mesh > Cube**, **Size** 0.3. [[G]], [[Z]], [[3.1]], [[Enter]].",
    "Энэ шоондоо **Array** нэм. **Shape** нь **Circle**, **Count** 10, **Radius** 0.9. Цамхгийн шүд бэлэн.",
  ]),
};
