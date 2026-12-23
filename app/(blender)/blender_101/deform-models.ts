import { make } from "./modifier-models";

const meshes = "deform";

export const deformModels = {
  "simple-steps": make("simple", { label: "Simple Deform modifier-ийн алхмууд", meshes, camera: { yaw: -1.1, pitch: 0.25, distance: 11.5, target: [0.2, 0, 0] } }, [
    "Шинэ файл нээгээд бэлэн байгаа шоогоо сонго. [[S]], [[Z]], [[3]], [[Enter]]. Дараа нь [[Ctrl + A]] дараад **Scale** сонго. Өндөр багана боллоо.",
    "**Add Modifier > Deform > Simple Deform**. **Twist** хэвээр нь үлдээгээд **Angle**-ыг 90, **Axis**-ыг **Z** болго. Багана мушгирахын оронд эвдэрнэ. Дунд нь нугарах цэг алга.",
    "[[Tab]], [[A]] дараад баруун товч, **Subdivide** сонго. Самбарт **Number of Cuts** 10 гэж өгөөд [[Tab]] дарж гар. Одоо жигд мушгирлаа.",
    "**Angle**-ыг 180 болго. Мушгирсан цамхаг.",
    "**Taper** дараад **Factor**-ыг -0.8 болго. Дээшээ нарийсна.",
    "**Bend** дараад **Angle**-ыг 90, **Axis**-ыг **Y** болго. Багана нумарна.",
  ]),
  "displace-steps": make("displace", { label: "Displace modifier-ийн алхмууд", meshes, camera: { yaw: -1.1, pitch: 0.5, distance: 15, target: [0, 0, 0] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > Grid**, самбарт **X Subdivisions** 40, **Y Subdivisions** 40, **Size** 10.",
    "**Add Modifier > Deform > Displace**. Texture байхгүй тул хавтгай бүхэлдээ дээшилнэ.",
    "Modifier дээрх **New** товчийг дар. **Properties** хэсгийн **Texture** табд **Type**-ыг **Clouds**, **Size**-ыг 2 болго. Жижиг долгио гарна.",
    "**Modifiers** таб руугаа буцаж **Strength**-ийг 4 болго. Object Mode-д баруун товч дараад **Shade Smooth**. Уул, хөндий бэлэн.",
  ]),
  "curve-steps": make("curve", { label: "Curve modifier-ийн алхмууд", meshes, camera: { yaw: -1.3, pitch: 0.75, distance: 12.5, target: [0, 0.4, 0] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Curve > Bézier**. [[S]], [[5]], [[Enter]]. Энэ бол төмөр зам.",
    "[[Shift + A]], **Mesh > Cube**, **Size** 0.6. **Array** нэмээд **Count** 8, **Offset**-ийн X 1.2, Y 0, Z 0. Найман вагон.",
    "Мөн шоондоо **Add Modifier > Deform > Curve** нэм. **Curve Object** талбарт муруйгаа заа. Вагонууд замаа дагаж эгнэнэ.",
    "[[G]], [[X]], [[4]], [[Enter]]. Галт тэрэг замаараа урагш явна.",
  ]),
  "lattice-steps": make("lattice", { label: "Lattice modifier-ийн алхмууд", meshes, camera: { yaw: -1.2, pitch: 0.2, distance: 6, target: [0, 0, 0] } }, [
    "Шинэ файл нээгээд шоог устга. [[Shift + A]], **Mesh > Monkey**.",
    "Сармагчин сонгогдсон хэвээр байхад [[Shift + A]], **Lattice > Lattice Deform Selected**. Толгойг хүрээлсэн тор үүсэж, modifier нь өөрөө нэмэгдэнэ.",
    "[[Tab]] дарж торны **дээд** дөрвөн цэгийг сонго. [[S]], [[1.6]], [[Enter]]. Толгойн дээд тал томорно.",
    "**Доод** дөрвөн цэгийг сонгоод [[S]], [[0.5]], [[Enter]]. Эрүү нь нарийсна.",
    "[[Tab]] дарж гараад торыг [[H]] дарж нуу. Харь гаригийн сармагчин бэлэн.",
  ]),
  "shrinkwrap-steps": make("shrinkwrap", { label: "Shrinkwrap modifier-ийн алхмууд", meshes, camera: { yaw: -1.1, pitch: 0.6, distance: 5, target: [0, 0, 0.25] } }, [
    "Шинэ файл нээгээд шоог устга. **UV Sphere** нэм. Дараа нь **Grid** нэмж, самбарт **X Subdivisions** 20, **Y Subdivisions** 20, **Size** 1.2. [[G]], [[Z]], [[1.3]], [[Enter]].",
    "Grid-ээ сонгоод **Add Modifier > Deform > Shrinkwrap**. **Target** талбарт бөмбөгөө заа. Хавтгай бөмбөгт наалдана. Зарим хэсэг нь бөмбөг дотор шигдэж харагдахгүй байна.",
    "**Offset**-ийг 0.02 болго. Наалт гадаргуугаас үл ялиг хөндийрч, бүтэн харагдана.",
    "**Solidify** нэмээд **Thickness** 0.05, **Offset** 1. Зузаантай наалт боллоо.",
  ]),
  "road-steps": make("road", { label: "Уулын зам хийх алхмууд", meshes, camera: { yaw: -1.25, pitch: 0.75, distance: 17.5, target: [0, 0, 0] } }, [
    "**Displace** хэсгийн 1-3-р алхмаар газар үүсгээд **Strength**-ийг 2 болго. Намхан толгод гарна.",
    "[[Shift + A]], **Curve > Bézier**. [[S]], [[4.5]], [[Enter]]. Зарим хэсэг нь газрын доогуур орсон ч зүгээр.",
    "**Grid** нэм: **X Subdivisions** 100, **Y Subdivisions** 4, **Size** 1. [[S]], [[X]], [[9.3]], [[Enter]]. [[S]], [[Y]], [[0.6]], [[Enter]]. [[Ctrl + A]], **Scale**. Дараа нь [[Tab]], [[A]], [[G]], [[X]], [[4.65]], [[Enter]], [[Tab]]. Замын тууз бэлэн.",
    "Туузандаа **Curve** modifier нэмж, **Curve Object**-д муруйгаа заа. Тууз муруй дагана.",
    "**Shrinkwrap** нэм. **Target** нь газар, **Wrap Method** нь **Project**, **Axis** нь **Z**, **Negative**, **Positive** хоёуланг асаа. **Snap Mode** нь **Above Surface**, **Offset** 0.04. Муруйгаа [[H]] дарж нуу. Зам толгодыг даган буулаа.",
  ]),
};
