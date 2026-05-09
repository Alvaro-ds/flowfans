// Re-exports the IDL as Anchor's Idl type.
//
// The JSON is in Anchor 0.29 format (no "address" field), so we pin
// @coral-xyz/anchor@0.29.0 exactly and pass PROGRAM_ID separately to the
// Program constructor (not read from the IDL).

import type { Idl } from '@coral-xyz/anchor';
import idlJson from '../idl.json';

export const IDL = idlJson as Idl;
