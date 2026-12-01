import {
  randomBytes,
  scrypt as scryptFuncion,
  timingSafeEqual,
} from "node:crypto";

const LONGITUD_HASH = 64;
const PARAMETROS_SCRYPT = {
  N: 16_384,
  r: 8,
  p: 1,
  maxmem: 64 * 1024 * 1024,
};

async function derivarClave(clave: string, sal: string): Promise<Buffer> {
  return new Promise<Buffer>((resolver, rechazar) => {
    scryptFuncion(clave, sal, LONGITUD_HASH, PARAMETROS_SCRYPT, (error, resultado) => {
      if (error) {
        rechazar(error);
        return;
      }
      resolver(resultado);
    });
  });
}

/**
 * Genera un hash no reversible para almacenar contraseñas.
 * Nunca se debe guardar ni registrar la contraseña original.
 */
export async function crearHashClave(clave: string): Promise<string> {
  const sal = randomBytes(16).toString("hex");
  const hash = await derivarClave(clave, sal);

  return [
    "scrypt",
    PARAMETROS_SCRYPT.N,
    PARAMETROS_SCRYPT.r,
    PARAMETROS_SCRYPT.p,
    sal,
    hash.toString("hex"),
  ].join("$");
}

export async function verificarClave(
  clave: string,
  hashAlmacenado: string,
): Promise<boolean> {
  const [algoritmo, n, r, p, sal, hashHexadecimal] = hashAlmacenado.split("$");

  if (
    algoritmo !== "scrypt" ||
    n !== String(PARAMETROS_SCRYPT.N) ||
    r !== String(PARAMETROS_SCRYPT.r) ||
    p !== String(PARAMETROS_SCRYPT.p) ||
    !sal ||
    !hashHexadecimal ||
    !/^[a-f0-9]{128}$/i.test(hashHexadecimal)
  ) {
    return false;
  }

  const hashEsperado = Buffer.from(hashHexadecimal, "hex");
  const hashCalculado = await derivarClave(clave, sal);

  return (
    hashCalculado.length === hashEsperado.length &&
    timingSafeEqual(hashCalculado, hashEsperado)
  );
}
