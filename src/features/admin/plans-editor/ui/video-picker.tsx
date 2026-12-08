"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/shared/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/dialog";

import type { PlanVideoRef } from "../domain/plan-tree";
import {
  sportsFirst,
  toVideoSearch,
  VIDEO_SEARCH_MAX_LENGTH,
  VIDEO_STATUS_LABEL,
} from "../domain/video-search";

import { useSports, useVideoSearch } from "./use-plans";

const STATUS_VARIANT = {
  draft: "neutral",
  processing: "warning",
  ready: "success",
  failed: "danger",
} as const;

/** Espera entre teclas antes de buscar (como el buscador de /admin/videos). */
const SEARCH_DELAY_MS = 300;

type VideoPickerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Título del diálogo (por defecto «Agregar video»). */
  title?: string;
  /** Para qué es («A "Golpe recto". Busca por ID o título.»). */
  description: string;
  /** Solo se pueden elegir videos listos (la muestra gratis: la API rechaza los demás). */
  onlyReady?: boolean;
  /** Cómo se marcan los que ya están (por defecto «Agregado»). */
  selectedLabel?: string;
  /** El deporte del plan: el buscador arranca filtrado por él. */
  sport: string;
  /** Los que ya tiene el ejercicio: salen marcados y no se pueden volver a elegir. */
  selectedIds: readonly string[];
  onPick: (video: PlanVideoRef) => void;
  /**
   * A dónde vuelve el foco al cerrar: el botón que lo abrió o, si el video elegido llenó el
   * ejercicio y el botón ya no está, el aviso del máximo.
   */
  returnFocus: () => HTMLElement | null;
};

/**
 * Buscador de videos para adjuntar a un ejercicio (spec `VideoPicker`, TF-38): `Command` dentro de
 * un `Dialog`, a pantalla completa en el celular. Busca en la API por ID o título y filtra por
 * deporte; elegir un video lo agrega y cierra.
 */
export function VideoPicker({
  open,
  onOpenChange,
  title = "Agregar video",
  description,
  onlyReady = false,
  selectedLabel = "Agregado",
  sport,
  selectedIds,
  onPick,
  returnFocus,
}: VideoPickerProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // Se abre sin DialogTrigger: el foco vuelve a mano al botón «Buscar video».
        onCloseAutoFocus={(event) => {
          const target = returnFocus();
          if (!target) return;
          event.preventDefault();
          target.focus();
        }}
        className={cn(
          "flex flex-col gap-3 sm:max-h-[min(40rem,calc(100dvh-4rem))] sm:max-w-lg",
          // Celular: pantalla completa, con el área segura.
          "max-sm:inset-0 max-sm:h-dvh max-sm:max-w-none max-sm:translate-0 max-sm:rounded-none max-sm:pt-[calc(1rem+env(safe-area-inset-top))] max-sm:pr-[calc(1rem+env(safe-area-inset-right))] max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))] max-sm:pl-[calc(1rem+env(safe-area-inset-left))] max-sm:ring-0",
        )}
      >
        <DialogHeader className="pr-10">
          <DialogTitle className="text-lg">{title}</DialogTitle>
          <DialogDescription className="break-words">{description}</DialogDescription>
        </DialogHeader>
        {/* Solo se monta abierto: cada vez arranca de cero. */}
        {open ? (
          <PickerBody
            sport={sport}
            selectedIds={selectedIds}
            onlyReady={onlyReady}
            selectedLabel={selectedLabel}
            onPick={(video) => {
              onPick(video);
              onOpenChange(false);
            }}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}

function PickerBody({
  sport: planSport,
  selectedIds,
  onlyReady,
  selectedLabel,
  onPick,
}: {
  sport: string;
  selectedIds: readonly string[];
  onlyReady: boolean;
  selectedLabel: string;
  onPick: (video: PlanVideoRef) => void;
}) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  const [sport, setSport] = useState<string | null>(planSport);

  useEffect(() => {
    const timer = setTimeout(() => setQ(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const search = useMemo(() => toVideoSearch(q, sport), [q, sport]);
  const results = useVideoSearch(search, true);
  const sports = useSports(true);
  // El deporte del plan siempre tiene su ficha (marcada al abrir), aunque los deportes no hayan
  // llegado o fallen: si no, la lista saldría filtrada sin que nada lo diga.
  const sportOptions = useMemo(() => {
    const list = sportsFirst(sports.data ?? [], planSport);
    return list.some((option) => option.code === planSport)
      ? list
      : [{ code: planSport, name: planSport }, ...list];
  }, [sports.data, planSport]);
  // Lo que se ve todavía es de la búsqueda anterior (texto sin enviar o resultados de antes): no
  // se puede elegir, para que Enter justo después de pegar un ID no agregue otro video.
  const stale = text.trim() !== q.trim() || results.isPlaceholderData;
  const searching = results.isFetching || stale;

  // El resaltado (↑↓ y Enter) lo lleva el componente: al llegar resultados nuevos queda en el
  // primero que se puede elegir. cmdk solo lo hace al escribir, y aquí los resultados llegan después.
  const [active, setActive] = useState("");
  const pickable = (video: PlanVideoRef) =>
    !selectedIds.includes(video.id) && (!onlyReady || video.status === "ready");
  const firstPickable = results.data?.items.find(pickable)?.id;
  useEffect(() => {
    setActive(firstPickable ?? "");
  }, [results.data, firstPickable]);

  return (
    <Command
      label="Buscar video por ID o título"
      value={active}
      onValueChange={setActive}
      shouldFilter={false}
      loop
      // Sin recorte ni esquinas: el borde y el anillo de foco del campo se ven completos (la lista
      // tiene su propio scroll).
      className="min-h-0 flex-1 gap-3 overflow-visible rounded-none! bg-transparent p-0"
    >
      {/* cmdk pone su propio id al campo y lo nombra con `label` (etiqueta oculta). */}
      <CommandInput
        value={text}
        onValueChange={setText}
        maxLength={VIDEO_SEARCH_MAX_LENGTH}
        placeholder="BOX-GOL-001 o «golpe recto»"
        spellCheck={false}
        enterKeyHint="search"
      />

      <div
        role="group"
        aria-label="Deporte"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 max-sm:-mx-4 max-sm:px-4"
      >
        <SportChip pressed={sport === null} onClick={() => setSport(null)}>
          Todos
        </SportChip>
        {sportOptions.map((option) => (
          <SportChip
            key={option.code}
            pressed={sport === option.code}
            onClick={() => setSport(option.code)}
          >
            {option.name}
          </SportChip>
        ))}
      </div>

      <p className="text-muted-foreground min-h-5 text-sm" role="status">
        {searching ? (
          <span className="inline-flex items-center gap-1.5">
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />
            Buscando…
          </span>
        ) : results.data ? (
          resultsSummary(results.data.items.length, results.data.total)
        ) : null}
      </p>

      {results.isError && !results.data ? (
        <div className="flex flex-col items-start gap-2" role="alert">
          <p className="text-danger text-sm">{errorMessage(results.error)}</p>
          <Button variant="outline" onClick={() => void results.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : (
        <CommandList
          aria-label="Videos"
          aria-busy={stale || undefined}
          className={cn(
            "-mx-1 max-h-none min-h-0 flex-1 px-1 transition-opacity sm:max-h-96",
            stale && "opacity-60",
          )}
        >
          {results.data?.items.map((video) => {
            const added = selectedIds.includes(video.id);
            return (
              <CommandItem
                key={video.id}
                value={video.id}
                disabled={!pickable(video) || stale}
                data-checked={added}
                onSelect={() => onPick(video)}
                className="min-h-11 gap-3 py-2"
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="font-mono">{video.id}</span>
                  <span className="text-muted-foreground truncate text-xs">{video.title}</span>
                </span>
                {added ? (
                  <span className="text-muted-foreground text-xs">{selectedLabel}</span>
                ) : video.status !== "ready" ? (
                  <Badge variant={STATUS_VARIANT[video.status]}>
                    {VIDEO_STATUS_LABEL[video.status]}
                  </Badge>
                ) : null}
              </CommandItem>
            );
          })}
        </CommandList>
      )}
    </Command>
  );
}

function resultsSummary(shown: number, total: number): string {
  if (total === 0) return "No hay videos con esa búsqueda.";
  if (shown < total) return `${shown} de ${total} videos. Escribe más para afinar.`;
  return total === 1 ? "1 video" : `${total} videos`;
}

function SportChip({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      size="sm"
      variant={pressed ? "default" : "outline"}
      aria-pressed={pressed}
      className="h-11 shrink-0 rounded-full px-4"
      onClick={onClick}
    >
      {children}
    </Button>
  );
}
