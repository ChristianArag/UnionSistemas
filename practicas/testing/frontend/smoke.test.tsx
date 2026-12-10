/**
 * Prueba de humo de la infraestructura de testing del frontend.
 *
 * No valida logica de negocio: comprueba que la suite puede importar codigo de
 * `frontend/src` a traves del alias `@/` (incluidos los imports que el propio
 * componente resuelve con ese alias) y renderizar React en jsdom.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PdfStatusBanner } from "@/components/ui/PdfStatusBanner";
import { toUpperCaseSafe } from "@/lib/textFormat";
import { cn, colLettersToIndex, indexToColLetters } from "@/lib/utils";

describe("alias @/ hacia frontend/src", () => {
  it("importa utilidades puras", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
    expect(toUpperCaseSafe("  informe  ")).toBe("INFORME");
    expect(toUpperCaseSafe(null)).toBe("");
  });

  it("mantiene la ida y vuelta entre letras e indices de columna", () => {
    for (const col of ["A", "J", "Z", "AA", "AJ"]) {
      expect(indexToColLetters(colLettersToIndex(col))).toBe(col);
    }
  });
});

describe("render de componentes en jsdom", () => {
  it("renderiza un componente que a su vez importa con el alias", () => {
    render(<PdfStatusBanner kind="success" title="PDF subido" message="2 archivos" />);

    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.getByText("PDF subido")).toBeInTheDocument();
    expect(screen.getByText("2 archivos")).toBeInTheDocument();
  });

  it("propaga la interaccion del usuario", async () => {
    const onClose = vi.fn();
    render(<PdfStatusBanner kind="error" title="Fallo la subida" onClose={onClose} />);

    await userEvent.click(screen.getByRole("button", { name: "Cerrar" }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
