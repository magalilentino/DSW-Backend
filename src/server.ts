import app from "./app.js";

// En los servicios de hosting el puerto lo asigna la plataforma por la variable PORT.
const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Server corriendo en el puerto ${PORT}`);
});
