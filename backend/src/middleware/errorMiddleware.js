export const errorHandler = (error, _req, res, _next) => {
  const status = error.status || (error.code === 11000 ? 409 : error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
  if (status >= 500) console.error(error);
  res.status(status).json({ message: status >= 500 ? "Internal server error" : error.message });
};
