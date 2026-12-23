import type { Lesson } from "./types";

// Хялбаршуулсан орчуулга: Blender Manual, Blender Documentation Team, CC BY-SA 4.0.
const lesson: Lesson = {
  id: "materials",
  title: "Shader ба texture",
  summary: "Node холбож өнгө, гялбаа, барзгар гадаргуу, гэрэл, шил гаргана. Зэвтэй төмөр, лаав хийнэ",
  intro: [
    {
      type: "text",
      text: "**Material** нь дүрс юугаар хийгдсэн мэт харагдахыг тодорхойлно. Дотор нь хоёр зүйл бий. **Shader** нь гэрэл гадаргуу дээр тусаад яаж ойх, шингэх, нэвтрэхийг тооцоолно. **Texture** нь зураг эсвэл хээ бөгөөд гадаргуугийн цэг бүрд өөр өөр утга өгнө."
    },
    {
      type: "image",
      src: "/assets/blender_101/materials-exercise.webp",
      width: 1000,
      height: 400,
      alt: "Жүрж, ногоон шил, зэвтэй төмөр, хад чулуу, лаав материалтай таван бөмбөг",
      caption: "Энэ хичээлд хийх материалууд. Бүгд нэг ижил бөмбөгөөс гарсан."
    },
    {
      type: "note",
      label: "Эхлэхийн өмнө",
      text: "Алхмуудыг Blender 5.3 дээр шалгаж, зургуудыг **Cycles**-ээр рендерлэсэн. Өөр хувилбарт зарим нэр ялимгүй өөр байж болно, жишээ нь Noise Texture-ийн **Factor** гаралт хуучин хувилбарт **Fac** гэж бичигдсэн."
    }
  ],
  sections: [
    {
      id: "materials-1",
      title: "Материал үүсгэх",
      group: "Тоо сольж гаргах",
      blocks: [
        {
          type: "list",
          ordered: true,
          items: [
            "[[Shift + A]], **Mesh > UV Sphere** нэм. Баруун товч дараад **Shade Smooth** сонго.",
            "Цонхны дээд талын **Shading** workspace руу ор. Дээд талд нь 3D Viewport, доод талд нь **Shader Editor** байна.",
            "Shader Editor-ийн дээд талын **New** товчийг дар. Дүрс дээр материал байвал энэ товчны оронд нэр нь харагдана."
          ]
        },
        {
          type: "table",
          head: ["Харагдац", "Юу харуулдаг вэ"],
          rows: [
            ["**Solid**", "Зөвхөн хэлбэр. Материал бүрэн харагдахгүй"],
            ["**Material Preview**", "Бэлэн гэрэлтэй хурдан харагдац. Shading workspace үүгээр нээгдэнэ"],
            ["**Rendered**", "Таны тавьсан гэрэлтэй, эцсийн зурагтай хамгийн ойр"]
          ]
        },
        {
          type: "text",
          text: "Харагдацыг 3D Viewport-ын баруун дээд буланд байгаа дөрвөн дугуй товчоор, эсвэл [[Z]] дарж солино."
        },
        {
          type: "text",
          text: "Доод талд **Principled BSDF**, **Material Output** гэсэн хоёр **node** буюу хайрцаг бэлэн холбоотой байна. Эхний гурван хэсэгт шугам татах хэрэггүй, зөвхөн **Principled BSDF** дээрх тоог сольно."
        }
      ]
    },
    {
      id: "materials-3",
      title: "Principled BSDF: өнгө, Metallic, Roughness",
      blocks: [
        {
          type: "text",
          text: "**Principled BSDF** ганцаараа бараг бүх материалыг гаргаж чадна. Мод, хуванцар, төмөр, шил бүгд үүний тоог өөрчилсөн хувилбарууд юм. Эхлээд гурван тохиргоог ойлгоход хангалттай."
        },
        { type: "widget", name: "material-lab" },
        {
          type: "table",
          head: ["Тохиргоо", "Үүрэг"],
          rows: [
            ["**Base Color**", "Үндсэн өнгө. Металл биш материалд үүнийг **diffuse** буюу сарнисан өнгө гэж нэрлэдэг"],
            ["**Metallic**", "0 металл биш, 1 металл. Дундын тоог зөвхөн зэв, тоос шиг холимог газарт хэрэглэнэ"],
            ["**Roughness**", "0 толь шиг гөлгөр, 1 бүрэн бүдэг"]
          ]
        },
        {
          type: "note",
          label: "Hex код",
          text: "Энэ хичээлд өнгийг кодоор нь бичсэн. Дээрх бөмбөгийн өнгө **D9532C**. Өнгөн дээр дараад гарч ирэх цонхны **Hex** нүдэнд бичнэ."
        },
        {
          type: "more",
          title: "Diffuse гэж юу вэ",
          blocks: [
            {
              type: "text",
              text: "Гэрэл гадаргуу дээр тусаад бүх зүгт жигд сарнихыг хэлнэ. Цаас, шавар, даавуу ингэж харагддаг. Тусдаа **Diffuse BSDF** node бас бий, гэхдээ Principled BSDF дээр **Metallic** 0, **Roughness** 1 болгоход бараг ижил үр дүн гарна."
            }
          ]
        }
      ]
    },
    {
      id: "materials-8",
      title: "Emission: гэрэлтүүлэх",
      blocks: [
        {
          type: "text",
          text: "Гадаргуу өөрөө гэрэл цацруулна. Дэлгэц, гэрлийн шил, неон, галд хэрэглэнэ. Үр дүнг нь харахын тулд 3D Viewport-ыг **Rendered** болгож, бусад гэрлээ сулруул."
        },
        { type: "widget", name: "emission" },
        {
          type: "note",
          label: "Эргэн тойрон гэрэлтэхгүй байвал",
          text: "Энэ зургийг **Cycles**-ээр гаргасан. **EEVEE** дээр **Render Properties** дотроос **Raytracing**-ийг асаа, гэхдээ нөлөө нь Cycles-ээс сул байж болно."
        },
        {
          type: "more",
          title: "Тусдаа Emission node",
          blocks: [
            {
              type: "text",
              text: "**Emission** нэртэй тусдаа node ч бий. Дүрс зөвхөн гэрэлтэх бол түүнийг Principled BSDF-ийн оронд шууд **Surface** руу холбоно."
            }
          ]
        }
      ]
    },
    {
      id: "materials-9",
      title: "Glass: шил",
      blocks: [
        {
          type: "text",
          text: "**Transmission** нь гэрлийг дүрс дундуур нэвтрүүлнэ. Шил, ус, мөс ингэж гарна."
        },
        { type: "widget", name: "glass" },
        {
          type: "note",
          label: "EEVEE дээр шил тунгалаг болохгүй байвал",
          text: "**Render Properties** дотор **Raytracing**-ийг, **Material Properties > Settings** дотор **Raytraced Transmission**-ийг асаа. **Cycles** дээр нэмэлт тохиргоо хэрэггүй."
        },
        {
          type: "more",
          title: "Ус, мөс, алмаз гаргах",
          blocks: [
            {
              type: "text",
              text: "**IOR** нь гэрэл хэр их хугарахыг заана. Материал бүр өөрийн тоотой."
            },
            {
              type: "table",
              head: ["Материал", "IOR"],
              rows: [
                ["Мөс", "1.31"],
                ["Ус", "1.33"],
                ["Шил", "1.5"],
                ["Алмаз", "2.42"]
              ]
            },
            {
              type: "text",
              text: "Тусдаа **Glass BSDF** node нь **Color**, **Roughness**, **IOR** гурвуулаа ижил утгатай, зөвхөн шилэнд зориулагдсан."
            }
          ]
        }
      ]
    },
    {
      id: "materials-2",
      title: "Node холбох",
      group: "Node холбож гаргах",
      blocks: [
        {
          type: "text",
          text: "Одоо гадаргуугийн цэг бүрд өөр өөр утга өгнө. Үүний тулд шинэ node нэмж, шугамаар холбоно. Зүүн талын цэг нь **оролт**, баруун талын цэг нь **гаралт**. Мэдээлэл зүүнээс баруун тийш урсаж, эцэст нь **Material Output**-д хүрнэ. Түүнд хүрээгүй node ямар ч нөлөөгүй."
        },
        {
          type: "table",
          head: ["Үйлдэл", "Яаж хийх вэ"],
          rows: [
            ["Node нэмэх", "[[Shift + A]] дараад нэрийг нь бичиж хайна"],
            ["Холбох", "Гаралтын цэгээс оролтын цэг рүү чирнэ"],
            ["Дундуур нь оруулах", "Node-оо шугам дээр чирч тавина"],
            ["Устгах", "Node-оо сонгоод [[X]]"]
          ]
        },
        {
          type: "note",
          label: "Дүрэм",
          text: "Ногоон цэгийг зөвхөн ногоонтой холбо. Саарал, шар хоёрыг хооронд нь холбож болно: өнгийг тоо руу холбоход тод байдал нь тоо болж хувирна, хар нь 0, цагаан нь 1."
        },
        {
          type: "more",
          title: "Цэгийн өнгө, нэмэлт товчлол",
          blocks: [
            {
              type: "text",
              text: "Цэгийн өнгө нь ямар төрлийн мэдээлэл дамжуулж байгааг хэлнэ."
            },
            {
              type: "table",
              head: ["Цэгийн өнгө", "Төрөл", "Жишээ"],
              rows: [
                ["Саарал", "Тоо", "Roughness, Metallic, Height"],
                ["Шар", "Өнгө", "Base Color"],
                ["Хөх ягаан", "Чиглэл", "Normal, Displacement"],
                ["Ногоон", "Shader", "BSDF гаралтаас Surface руу"]
              ]
            },
            {
              type: "table",
              head: ["Үйлдэл", "Яаж хийх вэ"],
              rows: [
                ["Шугам таслах", "[[Ctrl]] дарж байгаад баруун товчоор шугамыг хөндлөн зурна"],
                ["Node түр унтраах", "Node-оо сонгоод [[M]]"]
              ]
            }
          ]
        }
      ]
    },
    {
      id: "materials-4",
      title: "Noise Texture ба Color Ramp",
      blocks: [
        {
          type: "text",
          text: "**Noise Texture** нь санамсаргүй толбо үүсгэнэ. **Color Ramp** нь тэр толбоны хар, цагаан утгыг таны сонгосон өнгөөр сольдог. Энэ хоёр хамтдаа хамгийн их хэрэглэгддэг хослол юм."
        },
        { type: "widget", name: "noise" },
        {
          type: "table",
          head: ["Тохиргоо", "Үүрэг"],
          rows: [
            ["Noise **Scale**", "Толбоны хэмжээ. Их тоо бол жижиг, олон толбо"],
            ["Noise **Detail**", "Нарийн ширийн зүйлийн хэмжээ"],
            ["Color Ramp-ийн цэг", "Цэгээ дарж сонгоод доор нь байрлал (**Pos**), өнгийг нь өгнө"]
          ]
        },
        {
          type: "more",
          title: "Нэмэлт тохиргоо",
          blocks: [
            {
              type: "table",
              head: ["Тохиргоо", "Үүрэг"],
              rows: [
                ["Noise **Distortion**", "Толбыг мушгина. Гантиг, утаа гаргахад"],
                ["Color Ramp **Constant**", "**Linear**-ыг үүгээр сольбол өнгө хооронд шилжилтгүй, огцом солигдоно"]
              ]
            }
          ]
        }
      ]
    },
    {
      id: "materials-5",
      title: "Bump: барзгар мэт харагдуулах",
      blocks: [
        {
          type: "text",
          text: "**Normal** нь гадаргуугийн цэг бүр аль зүг рүү харж байгааг хэлдэг чиглэл юм. Гэрэл сүүдэр үүнээс хамаарна. **Bump** нь хар цагаан утгыг өндөр, нам гэж уншаад Normal-ыг хазайлгадаг. Дүрсийн хэлбэр өөрчлөгдөхгүй, зөвхөн гэрэл өөрөөр тусна."
        },
        { type: "widget", name: "bump" },
        {
          type: "table",
          head: ["Тохиргоо", "Үүрэг"],
          rows: [
            ["**Height**", "Хар нь нам, цагаан нь өндөр"],
            ["**Distance**", "Өндөр, намын зөрүү"]
          ]
        },
        {
          type: "more",
          title: "Нэмэлт тохиргоо",
          blocks: [
            {
              type: "table",
              head: ["Тохиргоо", "Үүрэг"],
              rows: [
                ["**Strength**", "Нөлөөг 0-ээс 1 хүртэл сулруулах"],
                ["**Invert**", "Товгор, хонхрыг солих"]
              ]
            }
          ]
        }
      ]
    },
    {
      id: "materials-6",
      title: "PBR texture ба Normal Map",
      blocks: [
        {
          type: "text",
          text: "**PBR** (Physically Based Rendering) нь материалыг бодит гэрлийн хуулиар дүрслэх арга. Principled BSDF яг үүнд зориулагдсан. Интернэтээс татдаг PBR материал нь нэг гадаргуугийн хэд хэдэн зургаас бүрдэх бөгөөд зураг бүрийг өөр оролт руу холбоно."
        },
        {
          type: "table",
          head: ["Зураг", "Color Space", "Хаашаа холбох вэ"],
          rows: [
            ["Color, Albedo, Diffuse", "**sRGB**", "**Base Color**"],
            ["Roughness", "**Non-Color**", "**Roughness**"],
            ["Metallic, Metalness", "**Non-Color**", "**Metallic**"],
            ["Normal", "**Non-Color**", "**Normal Map** node-оор дамжуулж **Normal**"],
            ["Height, Displacement", "**Non-Color**", "**Displacement** node-оор дамжуулж **Material Output**"]
          ]
        },
        {
          type: "note",
          label: "Яагаад Non-Color вэ",
          text: "Эдгээр зураг нь өнгө биш, тоо хадгалдаг. **sRGB** үлдээвэл Blender утгыг нь өөрчилж, гялбаа, товгор нь буруу гарна."
        },
        {
          type: "text",
          text: "Дасгал хийхийн тулд доорх гурван зургийг тат. Дараа нь **Plane** нэмж босгоод материал үүсгэ."
        },
        {
          type: "files",
          items: [
            { href: "/assets/blender_101/brick_color.jpg", name: "brick_color.jpg" },
            { href: "/assets/blender_101/brick_roughness.jpg", name: "brick_roughness.jpg" },
            { href: "/assets/blender_101/brick_normal.jpg", name: "brick_normal.jpg" }
          ]
        },
        { type: "widget", name: "pbr" },
        {
          type: "text",
          text: "**Normal map** нь Bump-тай адил гэрлийг хуурдаг боловч өндрийн оронд чиглэлийг шууд өнгөөр хадгалдаг. Тиймээс зураг нь хөх ягаан харагддаг."
        },
        {
          type: "more",
          title: "Интернэтээс татсан зураг ашиглах",
          blocks: [
            {
              type: "text",
              text: "Зургийн нэрэнд **DX** гэж байвал DirectX хэлбэрийнх тул Normal Map node дээр **DirectX** сонго, үгүй бол товгор нь хонхор болж харагдана."
            },
            {
              type: "note",
              label: "Хурдан арга",
              text: "**Edit > Preferences > Add-ons** дотроос **Node Wrangler**-ийг асаа. Principled BSDF-ээ сонгоод [[Ctrl + Shift + T]] дарж бүх зургаа нэг дор сонгоход Color Space, холболтыг нь өөрөө хийнэ. Зургийн файлын нэрээр нь таньдаг."
            }
          ]
        }
      ]
    },
    {
      id: "materials-7",
      title: "Displacement: хэлбэрийг өөрчлөх",
      blocks: [
        {
          type: "text",
          text: "**Displacement** нь гадаргууг үнэхээр зөөдөг. Нүх, ирмэг нь жинхэнэ болж, сүүдэр ч зөв унана. Зөөх цэг олон хэрэгтэй тул эхлээд бөмбөгт **Subdivision Surface** нэмж, **Levels Viewport**, **Render**-ийг 3 болго."
        },
        { type: "widget", name: "displacement" },
        {
          type: "table",
          head: ["", "Хэлбэр өөрчлөгдөх үү", "Хурд", "Хэзээ"],
          rows: [
            ["**Bump**", "Үгүй", "Хурдан", "Үрчлээ, ширхэг, бага зэргийн барзгар"],
            ["**Normal map**", "Үгүй", "Хурдан", "Бэлэн PBR зураг, тоглоомын загвар"],
            ["**Displacement**", "Тийм", "Удаан", "Хад, газрын гадарга, ойроос харагдах том товгор"]
          ]
        }
      ]
    },
    {
      id: "materials-10",
      title: "Дасгал: зэвтэй төмөр",
      group: "Бататгах",
      blocks: [
        {
          type: "text",
          text: "Нэг **Noise Texture**-ээр өнгө, металл, гялбаа, барзгарыг зэрэг удирдана. Ингэхэд зэвийн толбо бүх оролт дээр яг нэг газартаа таарна."
        },
        { type: "widget", name: "rust" },
        {
          type: "note",
          label: "Хялбар арга",
          text: "Color Ramp-аа сонгоод [[Shift + D]] дарж хуулаад, цэг, өнгийг нь л соль."
        }
      ]
    },
    {
      id: "materials-11",
      title: "Дасгал: лаав",
      blocks: [
        {
          type: "text",
          text: "Noise, Color Ramp, Emission, Displacement дөрвийг хамтад нь ашиглана. Бөмбөгт **Subdivision Surface** 3-р түвшинтэй байх хэрэгтэй."
        },
        { type: "widget", name: "lava" },
        {
          type: "note",
          label: "Нэмэлт",
          text: "Color Ramp-ийн цэгүүдийг зүүн, баруун тийш зөөж лаавын хэмжээг өөрчилж үз. Улбар шарыг цайвар хөхөөр сольбол мөсөн гараг болно."
        }
      ]
    },
    {
      id: "materials-12",
      title: "Гацвал",
      blocks: [
        {
          type: "table",
          head: ["Юу болоод байна", "Яах вэ"],
          rows: [
            ["Өнгө сольсон ч дүрс саарал хэвээр", "Viewport **Solid** дээр байна. [[Z]] дараад **Material Preview** сонго."],
            ["Дүрс бүхэлдээ ягаан болсон", "Зургийн файл олдохгүй байна. Image Texture дээр файлаа дахин сонго."],
            ["Node нэмсэн ч юу ч өөрчлөгдөхгүй", "**Material Output** хүртэл холбогдсон эсэхийг шалга."],
            ["Зураг сунасан эсвэл нэг өнгөтэй харагдана", "Дүрсэд **UV** хэрэгтэй. Edit Mode дотор [[A]], [[U]] дараад **Smart UV Project** сонго."],
            ["Гялбаа, товгор нь хачин гарсан", "Roughness, Normal зураг **Non-Color** эсэхийг шалга."],
            ["Bump бараг харагдахгүй", "**Distance**-ыг 0.05 хүртэл нэм."],
            ["Displacement хэлбэрийг өөрчлөхгүй", "**Settings** дотор **Displacement and Bump** сонгож, дүрсээ **Subdivision Surface**-ээр нягтруул."]
          ]
        }
      ]
    },
    {
      id: "materials-13",
      title: "Өөрийгөө шалгах",
      blocks: [
        {
          type: "quiz",
          items: [
            { question: "Өнгөлсөн алтыг ямар Metallic, Roughness-оор гаргах вэ?", answer: "Metallic 1, Roughness бага, жишээ нь 0.2" },
            { question: "Roughness зургийн Color Space юу байх ёстой вэ?", answer: "Non-Color" },
            { question: "Normal зургийг Principled BSDF-тэй ямар node-оор дамжуулж холбох вэ?", answer: "Normal Map" },
            { question: "Хар цагаан толбыг өөр өнгөтэй болгоход аль node хэрэгтэй вэ?", answer: "Color Ramp" },
            { question: "Bump, Displacement хоёр юугаараа ялгаатай вэ?", answer: "Bump зөвхөн гэрлийг өөрчилнө, Displacement дүрсийн хэлбэрийг үнэхээр өөрчилнө" },
            { question: "Principled BSDF-ээр шил гаргахад аль тохиргоог 1 болгох вэ?", answer: "Transmission-ий Weight" }
          ]
        }
      ]
    }
  ]
};

export default lesson;
