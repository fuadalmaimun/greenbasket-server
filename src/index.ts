// Local development entry: starts the server on a port.
import app from "./app";

const port = Number(process.env.PORT || 5000);
app.listen(port, () => {
  console.log(`GreenBasket server running on http://localhost:${port}`);
});
