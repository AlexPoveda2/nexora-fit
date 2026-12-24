import { formatCop } from "@/shared/lib/format-cop";

import { locationShares, type CountrySales, type Share } from "../domain/sales-report";
import { salesCountText } from "../domain/sales-summary";

/**
 * Las ventas por país y, dentro de cada uno, por ciudad (issue #220). La ubicación es aproximada:
 * sale de la IP de la compra con la base de DB-IP (back `politicas.md` `DAT-1`), y su licencia
 * (CC-BY 4.0) pide el crédito donde se muestra. Barras de un solo tono neutro, como los otros
 * repartos; los números siempre en texto.
 */
export function LocationSales({ rows }: { rows: CountrySales[] }) {
  const countries = locationShares(rows);
  return (
    <div className="flex flex-col gap-5">
      {countries.length === 0 ? (
        <p className="text-muted-foreground text-sm">Sin ventas en este rango.</p>
      ) : (
        <ul
          className="grid gap-x-8 gap-y-6 md:grid-cols-2 xl:grid-cols-3"
          aria-label="Ventas por país"
        >
          {countries.map((country) => (
            <li key={country.key} className="flex min-w-0 flex-col gap-3">
              <ShareRow share={country} strong />
              {country.cities.length > 0 ? (
                <ul
                  className="border-border ml-1 flex flex-col gap-2.5 border-l pl-3"
                  aria-label={`Ciudades de ${country.label}`}
                >
                  {country.cities.map((city) => (
                    <li key={city.key}>
                      <ShareRow share={city} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <p className="text-muted-foreground border-border border-t pt-3 text-xs">
        Ubicación aproximada, según la IP desde la que se compró (no se guarda la IP). Lo vendido
        antes y los links de pago van en «Sin ubicación».{" "}
        <a
          href="https://db-ip.com"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-foreground underline underline-offset-2"
        >
          IP Geolocation by DB-IP
        </a>
      </p>
    </div>
  );
}

function ShareRow({ share, strong = false }: { share: Share; strong?: boolean }) {
  const percent = Math.round(share.share * 100);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span
          className={strong ? "min-w-0 truncate font-semibold" : "min-w-0 truncate"}
          title={share.label}
        >
          {share.label}
        </span>
        <span className="font-medium whitespace-nowrap tabular-nums">
          {formatCop(share.totalCop)}
        </span>
      </div>
      <div
        className={
          strong
            ? "bg-muted h-2 overflow-hidden rounded-full"
            : "bg-muted h-1 overflow-hidden rounded-full"
        }
        aria-hidden
      >
        <div
          className={
            strong ? "bg-primary h-full rounded-full" : "bg-primary/60 h-full rounded-full"
          }
          // Una parte muy chica sigue viéndose (2 %), pero nunca pasa del 100 %.
          style={{ width: `${Math.min(100, Math.max(share.share > 0 ? 2 : 0, percent))}%` }}
        />
      </div>
      <p className="text-muted-foreground flex justify-between text-xs tabular-nums">
        <span>{salesCountText(share.count)}</span>
        <span>{`${percent} %`}</span>
      </p>
    </div>
  );
}
