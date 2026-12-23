import type { NodeModel } from "./lessons/types";

// Алхам бүрийн node-ийн байрлал, холболт, утга node-graphs.json дотор ижил дарааллаар байна.
// Тэр файл, node-*.webp рендерүүдийг Blender 5.3 дээр нэг скриптээр гаргасан.
export const nodeModels: Record<NodeModel, { label: string; steps: string[] }> = {
  noise: {
    label: "Noise Texture, Color Ramp",
    steps: [
      "Бөмбөгтөө шинэ материал үүсгэ. **Principled BSDF**, **Material Output** хоёр бэлэн холбоотой байна.",
      "[[Shift + A]] дараад **Noise Texture** нэм. **Factor** гаралтаас нь чирж **Base Color** руу холбо. Саарал толбо гарна.",
      "Noise-ийн **Scale**-ийг 3, **Detail**-ийг 8 болго. Scale бага байх тусам толбо том, Detail их байх тусам ирмэг нь нарийн болно.",
      "**Color Ramp** нэмээд хоёр node-ийн хоорондох шугам дээр тавь. Өөрөө дундуур нь холбогдоно.",
      "Color Ramp-ийн хар цэгийг 0.45, цагаан цэгийг 0.55 болгож ойртуул. Бүдэг толбо тод хил хязгаартай болно.",
      "Цэгүүдийн өнгийг соль: 0.48-д далайн хөх **1B4F8F**, 0.52-д элсэн шар **D8C27A**. **+** дарж гурав дахь цэг нэмээд 0.6-д ногоон **3F7A34** өг. Гараг бэлэн.",
    ],
  },
  bump: {
    label: "Bump",
    steps: [
      "Улбар шар материал бэлд: **Base Color** нь **E8791A**, **Roughness** 0.35. Гадаргуу нь толигор байна.",
      "**Noise Texture**, **Bump** нэм. Noise-ийн **Factor**-ыг Bump-ийн **Height** руу, Bump-ийн **Normal**-ыг Principled BSDF-ийн **Normal** руу холбо. **Distance** нь маш бага тул өөрчлөлт бараг харагдахгүй.",
      "Bump-ийн **Distance**-ыг 0.05 болго. Гадаргуу долгиотсон мэт харагдана.",
      "Noise-ийн **Scale**-ийг 30 болго. Жүржийн хальс гарлаа.",
    ],
  },
  pbr: {
    label: "PBR texture",
    steps: [
      "**brick_color.jpg** файлыг Shader Editor руу чирж оруул. **Image Texture** node үүснэ. **Color**-ыг нь **Base Color** руу холбо.",
      "**brick_roughness.jpg**-ийг оруулаад **Color Space**-ийг нь **Non-Color** болго. **Color**-ыг нь **Roughness** руу холбо. Тоосго гялтганаж, завсрын зуурмаг бүдэг болно.",
      "**brick_normal.jpg**-ийг оруулж, мөн **Non-Color** болго. **Normal Map** node нэмж, түүгээр дамжуулан **Normal** руу холбо. Тоосго бүр товойж харагдана.",
    ],
  },
  displacement: {
    label: "Displacement",
    steps: [
      "**Noise Texture**, **Displacement** нэм. Noise-ийн **Factor**-ыг **Height** руу, Displacement-ийн гаралтыг **Material Output**-ийн **Displacement** руу холбо.",
      "Displacement-ийн **Scale**-ийг 0.5 болго. Барзгар мэт боловч бөмбөгийн захын хүрээ дугуй хэвээр. Одоохондоо зөвхөн bump шиг ажиллаж байна.",
      "**Material Properties > Settings** хэсэгт **Displacement**-ийг **Displacement and Bump** болго. Одоо дүрсийн хэлбэр өөрөө өөрчлөгдлөө.",
      "Noise-ийн **Scale**-ийг 2.5, **Detail**-ийг 10 болго. Хад чулуу гарлаа.",
    ],
  },
  emission: {
    label: "Emission",
    steps: [
      "Хар материал бэлд: **Base Color** нь **202020**. Principled BSDF дээрх **Emission** хэсгийг дэлгэ.",
      "Emission-ий **Color**-ыг **FF7A1A**, **Strength**-ийг 1 болго. Бөмбөг өөрөө гэрэлтэж, сүүдэргүй, жигд өнгөтэй болно.",
      "**Strength**-ийг 8 болго. Эргэн тойрноо гэрэлтүүлнэ.",
    ],
  },
  glass: {
    label: "Шил",
    steps: [
      "Шинэ материал үүсгээд Principled BSDF дээрх **Transmission** хэсгийг дэлгэ.",
      "**Base Color**-ыг цагаан, **Roughness**-ийг 0, Transmission-ий **Weight**-ийг 1 болго. Тунгалаг шил гарна.",
      "**Roughness**-ийг 0.25 болго. Царцаасан шил шиг бүдгэрнэ.",
      "**Roughness**-ийг буцааж 0 болгоод **Base Color**-т **8FD6B4** өг. Ногоон шил гарна.",
    ],
  },
  rust: {
    label: "Зэвтэй төмөр",
    steps: [
      "Цэвэр төмрөөс эхэл: **Base Color** нь **B9BDC2**, **Metallic** 1, **Roughness** 0.3.",
      "**Noise Texture** (**Scale** 3, **Detail** 12), **Color Ramp** нэмж **Base Color** руу холбо. Цэгүүд: 0.46 саарал **B9BDC2**, 0.5 хүрэн **8A4A22**, 0.62 бараан хүрэн **4A1F0E**.",
      "Хоёр дахь **Color Ramp** нэм: 0.49 цагаан, 0.51 хар. **Metallic** руу холбо. Цагаан хэсэг металл хэвээр, хар хэсэг буюу зэв металл биш болно.",
      "Гурав дахь **Color Ramp** нэм: 0.48 саарал **959595**, 0.7 цагаан. **Roughness** руу холбо. Төмөр гялалзаж, зэв бүдэг болно.",
      "**Bump** нэм. Гурав дахь Color Ramp-ийг **Height** руу, Bump-ийг **Normal** руу холбоод **Distance**-ыг 0.1 болго. Зэв барзгар болно.",
    ],
  },
  lava: {
    label: "Лаав",
    steps: [
      "Хар чулуунаас эхэл: **Base Color** нь **1A1512**, **Roughness** 0.9.",
      "**Noise Texture** (**Scale** 3, **Detail** 8), **Color Ramp** нэмж Emission-ий **Color** руу холбо. Цэгүүд: 0.36 улбар шар **FF6A00**, 0.43 улаан **C81E00**, 0.5 хар. Emission-ий **Strength** 1.",
      "**Strength**-ийг 2 болго. Лаав илүү халуун харагдаж, эргэн тойрноо гэрэлтүүлнэ.",
      "**Displacement** нэм. Noise-ийн **Factor**-ыг **Height** руу холбож, **Scale**-ийг 0.4 болго. Гаралтыг нь **Material Output** руу холбоод Settings хэсэгт **Displacement and Bump** сонго. Чулуу товойж, лаав хонхорт үлдэнэ.",
    ],
  },
};
