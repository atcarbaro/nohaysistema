import i18next from "i18next";

export const locale = i18next.createInstance();
export const prepareLocale = () =>
  locale.init({
    lng: "es",
    fallbackLng: "es",
    interpolation: { escapeValue: false },
    resources: {
      es: {
        translation: {
          approve: "Aprobar",
          observe: "Observar",
          reject: "Rechazar",
          refer: "Derivar",
          stamped: {
            approve: "APROBADO",
            observe: "OBSERVADO",
            reject: "RECHAZADO",
            refer: "DERIVADO",
          },
          field: {
            ink: "Tinta",
            animal: "Mascota",
            paw: "Huella",
            name: "Nombre",
            id: "DNI",
            validUntil: "Vence",
            edition: "Versión",
            destination: "Domicilio nuevo",
            fee: "Importe (S/)",
            operation: "Operación",
            issued: "Emisión",
            registration: "Registro",
            signature: "Firma",
            medical: "Certificación médica",
          },
        },
      },
    },
  });
