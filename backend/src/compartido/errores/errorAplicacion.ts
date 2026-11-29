export class ErrorAplicacion extends Error {
  constructor(
    mensaje: string,
    public readonly estadoHttp: number = 500,
    public readonly codigo: string = "ERROR_INTERNO",
  ) {
    super(mensaje);
    this.name = "ErrorAplicacion";
  }
}
