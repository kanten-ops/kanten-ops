// Kanten Ops solo genera archivos Excel; el lector por flujos de exceljs (que es lo único que usa
// unzipper) no se usa. Si alguien lo llama, que falle claro.
const fallo = () => { throw new Error("unzipper no está disponible en Kanten Ops: el lector por flujos de exceljs no se usa."); };
module.exports = { Parse: fallo, Open: { buffer: fallo, file: fallo }, Extract: fallo };
