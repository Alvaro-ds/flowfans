// Reexporta el IDL como tipo Idl de Anchor.
//
// El JSON está en formato Anchor 0.29 (sin campo "address"), por eso usamos
// @coral-xyz/anchor@0.29.0 exacto y pasamos el PROGRAM_ID por separado al
// constructor de Program (no se lee del IDL).

import type { Idl } from '@coral-xyz/anchor';
import idlJson from '../idl.json';

export const IDL = idlJson as Idl;
