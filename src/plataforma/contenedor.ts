// ¿Se compiló como contenedor de Capacitor (app de iPhone y Android)? Lo fija next.config.ts al exportar. Es verdadero
// también en el navegador que abre esa exportación (las pruebas de navegador), no solo dentro del teléfono.
export const esContenedor = (): boolean => process.env.NEXT_PUBLIC_KANTEN_APP === "1";
