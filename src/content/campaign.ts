import { roll } from "./week";
import { z } from "zod";

export const documents = {
  identity: {
    title: "Cédula de identidad",
    fields: ["name", "id", "validUntil"],
  },
  form: {
    title: "Formulario único",
    fields: ["name", "id", "edition", "destination", "ink"],
  },
  receipt: { title: "Comprobante de pago", fields: ["fee", "operation"] },
  address: {
    title: "Certificado domiciliario",
    fields: ["issued", "destination", "registration"],
  },
  affidavit: {
    title: "Declaración jurada",
    fields: ["signature", "medical", "ink"],
  },
  vaccine: {
    title: "Constancia de vacunas y huella",
    fields: ["animal", "issued", "paw", "ink"],
  },
} as const;

export const documentIds = Object.keys(documents) as Array<
  keyof typeof documents
>;
export type DocumentId = keyof typeof documents;
export type Field = (typeof documents)[DocumentId]["fields"][number];
export const procedures = {
  license: {
    title: "Licencia de funcionamiento",
    documents: ["identity", "form", "receipt", "affidavit"],
    speech: "Necesito abrir mi puesto. Ya pagué la tasa.",
  },
  existence: {
    title: "Constancia de existencia",
    documents: ["identity", "affidavit"],
    speech: "Vengo en persona a certificar que sigo aquí.",
  },
  move: {
    title: "Permiso de mudanza",
    documents: ["identity", "form", "address"],
    speech: "Mis cajas están listas. Falta el permiso.",
  },
  pet: {
    title: "Permiso para mascota",
    documents: ["identity", "form", "vaccine"],
    speech: "Solicito permiso para mi perro. Él ya dejó su huella.",
  },
} satisfies Record<
  string,
  { title: string; documents: DocumentId[]; speech: string }
>;
export type Procedure = keyof typeof procedures;

const ruleSchema = z.discriminatedUnion("key", [
  z.object({ key: z.literal("edition"), value: z.enum(["3A", "3B", "3C"]) }),
  z.object({ key: z.literal("fee"), value: z.number().int().positive() }),
  z.object({ key: z.literal("medical"), value: z.boolean() }),
  z.object({ key: z.literal("validDays"), value: z.number().int().positive() }),
]);
const circular = z.object({
  number: z.number().int().positive(),
  rule: ruleSchema,
  text: z.string(),
});
const daySchema = z.object({
  headline: z.string(),
  briefing: z.string(),
  circulars: z.array(circular).min(1).max(2),
});
export type Rule = z.infer<typeof ruleSchema>;
export const days = z
  .tuple([daySchema, daySchema, daySchema, daySchema, daySchema])
  .parse([
    {
      headline: "La Dirección inaugura la ventanilla 07",
      briefing:
        "El archivo devolverá los formularios antiguos, aunque se hayan impreso esta mañana.",
      circulars: [
        {
          number: 101,
          rule: { key: "edition", value: "3B" },
          text: "Solo se admite el formulario 3B.",
        },
      ],
    },
    {
      headline: "Pensiones exige una segunda prueba de vida",
      briefing:
        "Cuando el testigo y la persona viva son la misma persona, se solicita respaldo médico.",
      circulars: [
        {
          number: 102,
          rule: { key: "medical", value: true },
          text: "La declaración de existencia debe incluir certificación médica.",
        },
      ],
    },
    {
      headline: "Sube el costo de abrir un negocio",
      briefing:
        "El banco cobrará la diferencia aunque el quiosco siga cerrado.",
      circulars: [
        {
          number: 103,
          rule: { key: "fee", value: 28 },
          text: "La tasa de licencia sube a 28 soles.",
        },
      ],
    },
    {
      headline: "La Dirección lanza el formulario simplificado",
      briefing:
        "Los certificados de mudanza conservan su validez durante veinte días.",
      circulars: [
        {
          number: 104,
          rule: { key: "edition", value: "3C" },
          text: "El formulario 3C sustituye al 3B.",
        },
        {
          number: 105,
          rule: { key: "validDays", value: 20 },
          text: "El certificado domiciliario vale 20 días desde su emisión.",
        },
      ],
    },
    {
      headline: "Circular rectificatoria llega antes de su antecedente",
      briefing:
        "Si dos circulares se contradicen, prevalece la de número mayor, sin importar en qué orden llegaron.",
      circulars: [
        {
          number: 107,
          rule: { key: "fee", value: 24 },
          text: "Rectificación: la tasa vigente es de 24 soles.",
        },
        {
          number: 106,
          rule: { key: "fee", value: 32 },
          text: "Se fija la tasa de licencia en 32 soles.",
        },
      ],
    },
  ]);

export const defects = {
  mismatch: {
    title: "Datos de identidad discordantes",
    question: "¿Por qué difieren los datos de identidad?",
    answer:
      "Copiaron el número de la fila de arriba en la mesa de orientación.",
  },
  expired: {
    title: "Documento fuera de vigencia",
    question: "¿Puede acreditar la vigencia?",
    answer:
      "Para renovar me dieron una cita después de la fecha de vencimiento.",
  },
  signature: {
    title: "Firma sin acreditar",
    question: "¿Quién firmó la declaración?",
    answer: "Me dijeron que bastaba con poner el nombre del profesional.",
  },
  edition: {
    title: "Formulario desactualizado",
    question: "¿Dónde obtuvo esta versión?",
    answer: "En el cartel de descarga de esta misma oficina.",
  },
  fee: {
    title: "Tasa incorrecta",
    question: "¿Cuánto pagó en el banco?",
    answer: "La cajera usó la tabla que tenía pegada al vidrio.",
  },
  missing: {
    title: "Requisito faltante",
    question: "¿Trae el requisito que falta?",
    answer: "Tengo una copia más. ¿Puede verla?",
  },
} as const;
export type Defect = keyof typeof defects;
const citizenSchema = z.object({
  name: z.string(),
  procedure: z.enum(["license", "existence", "move", "pet"]),
  defect: z.enum([
    "mismatch",
    "expired",
    "signature",
    "edition",
    "fee",
    "missing",
  ]),
  days: z.array(z.number().int().min(0).max(4)),
  speech: z.string(),
  answer: z.string(),
  aftermath: z.object({ approved: z.string(), pending: z.string() }),
  color: z.number().int(),
});
export const authored = z.record(z.string(), citizenSchema).parse({
  eulalia: {
    name: "Doña Eulalia",
    procedure: "existence",
    defect: "missing",
    days: [1, 4],
    speech:
      "Tengo 81 años. Cada mes me piden demostrar que todavía merezco cobrar la pensión.",
    answer: "El médico dejó la certificación en el reverso. Mire, aquí está.",
    color: 0x80618a,
    aftermath: {
      approved: "Pensiones libera el pago retenido de Eulalia.",
      pending:
        "Eulalia tendrá que pedir otro adelanto mientras Pensiones espera el sello.",
    },
  },
  ruben: {
    name: "Rubén",
    procedure: "license",
    defect: "fee",
    days: [2, 4],
    speech:
      "Si el viernes me decomisan el carrito, el lunes no tengo de qué vivir.",
    answer: "Pagué lo que decía el cartel. Lo cambiaron mientras hacía cola.",
    color: 0xa36a3e,
    aftermath: {
      approved:
        "Rubén vuelve a vender en la esquina con la resolución colgada del carrito.",
      pending: "El carrito de Rubén queda en el depósito municipal.",
    },
  },
  nephew: {
    name: "Esteban del Solar",
    procedure: "license",
    defect: "signature",
    days: [3, 4],
    speech:
      "Mi tío es ministro. Dijo que usted sabría qué hacer con la licencia.",
    answer:
      "Mi tío no se dedica a firmar planos. Ponga eso en su informe si quiere.",
    color: 0x4b6e86,
    aftermath: {
      approved:
        "El local del sobrino figura como abierto. La dirección sigue siendo un terreno vacío.",
      pending:
        "El ministerio pidió por escrito el nombre del funcionario que atendió a Esteban.",
    },
  },
  twins: {
    name: "Los gemelos Quispe",
    procedure: "move",
    defect: "mismatch",
    days: [2],
    speech:
      "Nos parecemos tanto que en orientación llenaron el formulario con el DNI de mi hermano.",
    answer:
      "Yo soy el titular de la cédula. Mi hermano trajo el formulario corregido.",
    color: 0x677e89,
    aftermath: {
      approved: "Los gemelos se mudan.",
      pending: "Los gemelos regresan a orientación.",
    },
  },
  chato: {
    name: "El Tramitador Chato",
    procedure: "license",
    defect: "signature",
    days: [3],
    speech:
      "Traje seis licencias. Revise todas si quiere, pero están en orden.",
    answer:
      "Cinco firmas son auténticas. La del último plano la consiguió otro gestor.",
    color: 0x78754f,
    aftermath: {
      approved: "Chato entrega el lote.",
      pending: "El lote vuelve al gestor.",
    },
  },
  dog: {
    name: "El Perro Firmante",
    procedure: "pet",
    defect: "missing",
    days: [4],
    speech: "Guau. Deja el formulario en la bandeja y levanta la pata.",
    answer:
      "Deja una huella en la constancia de vacunas. Ahora tiene los dos requisitos.",
    color: 0x9c7353,
    aftermath: {
      approved: "Sale con el permiso entre los dientes.",
      pending: "El perro sigue esperando.",
    },
  },
});

export const generator = {
  names: [
    "Inés Quispe",
    "Mauro Pezo",
    "Clara Rivas",
    "Néstor Apaza",
    "Ana Maita",
    "Luis Garay",
    "Hilda Cárdenas",
    "Damián Yupanqui",
    "María Lozano",
    "Nora Puma",
  ],
  colors: [0x597a66, 0x986d4e, 0x486984, 0x804955, 0x705e83],
  routes: [
    [
      "existence",
      "license",
      "move",
      "existence",
      "license",
      "move",
      "license",
      "move",
    ],
    [
      "existence",
      "move",
      "license",
      "move",
      "license",
      "move",
      "existence",
      "license",
    ],
    [
      "license",
      "existence",
      "move",
      "license",
      "existence",
      "move",
      "existence",
      "license",
    ],
    [
      "move",
      "license",
      "existence",
      "move",
      "license",
      "move",
      "license",
      "existence",
    ],
    [
      "license",
      "move",
      "existence",
      "license",
      "move",
      "license",
      "existence",
      "move",
    ],
  ] as Procedure[][],
};
export function bulletinFor(day: number, seed: number) {
  const bulletin = days[day];
  if (day !== 2 && day !== 3) return bulletin;
  const variant = roll(seed, day) % 3;
  return {
    ...bulletin,
    circulars: bulletin.circulars.map((circular) => {
      if (circular.rule.key === "fee") {
        const value = [28, 26, 30][variant];
        return {
          ...circular,
          rule: { key: "fee" as const, value },
          text: "La tasa de licencia sube a " + value + " soles.",
        };
      }
      if (circular.rule.key === "validDays") {
        const value = [20, 18, 16][variant];
        return {
          ...circular,
          rule: { key: "validDays" as const, value },
          text:
            "El certificado domiciliario vale " +
            value +
            " días desde su emisión.",
        };
      }
      return circular;
    }),
    briefing:
      day === 3
        ? "Revise el nuevo plazo antes de aceptar un certificado."
        : bulletin.briefing,
  };
}
