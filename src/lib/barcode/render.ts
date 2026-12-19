import "server-only";
import { toBuffer, toSVG } from "bwip-js/node";
import { getSymbology, type SymbologyId } from "./symbologies";

export interface RenderOptions {
  symbology: SymbologyId;
  data: string;
  scale?: number;
  heightMm?: number;
  showText?: boolean;
  foreground?: string;
  background?: string;
}

function toBwipOptions(opts: RenderOptions) {
  const sym = getSymbology(opts.symbology);
  if (!sym) throw new Error(`Unknown symbology ${opts.symbology}`);
  const is1D = sym.dimension === "1D";
  return {
    bcid: opts.symbology,
    text: opts.data,
    scale: opts.scale ?? 3,
    ...(is1D ? { height: opts.heightMm ?? 15 } : {}),
    includetext: is1D ? (opts.showText ?? true) : false,
    textxalign: "center" as const,
    ...(opts.foreground ? { barcolor: opts.foreground.replace("#", "") } : {}),
    ...(opts.background ? { backgroundcolor: opts.background.replace("#", "") } : {}),
    paddingwidth: 4,
    paddingheight: 4,
  };
}

export function renderSvg(opts: RenderOptions): string {
  return toSVG(toBwipOptions(opts));
}

export function renderPng(opts: RenderOptions): Promise<Buffer> {
  return toBuffer(toBwipOptions(opts));
}
