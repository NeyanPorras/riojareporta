// Next.js llama a `register` una vez, cuando arranca el servidor y antes de atender pedidos, en
// cada runtime. Lo de Node va en su propio archivo, que se importa solo en Node: usa
// `process.exit`, que no existe en el runtime de Edge (ver la guía de instrumentación de Next.js).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./instrumentation-node");
  }
}
