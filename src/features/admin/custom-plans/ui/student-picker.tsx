"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useState, type Ref } from "react";

import { errorMessage } from "@/shared/lib/error-messages";
import { cn } from "@/shared/lib/utils";
import { Badge } from "@/shared/ui/badge";
import { Button } from "@/shared/ui/button";
import { Command, CommandInput, CommandItem, CommandList } from "@/shared/ui/command";

import type { StudentOption } from "../domain/custom-plan";

import { MIN_STUDENT_QUERY, useStudentSearch } from "./use-custom-plans";

const SEARCH_DELAY_MS = 300;

type StudentPickerProps = {
  value: StudentOption | null;
  onChange: (student: StudentOption | null) => void;
  /** Nombre accesible del buscador: cmdk le pone su propio id, así que no sirve `<label for>`. */
  label: string;
  /** El campo de búsqueda, para enfocarlo cuando falta el alumno. */
  inputRef?: Ref<HTMLInputElement>;
  errorId?: string;
  invalid?: boolean;
};

/**
 * Buscador de alumno (`Command`, spec `CustomPlanForm`): por nombre, correo, ID público o código.
 * Elegido, se ve su tarjeta con «Cambiar». El texto se busca en el cuerpo de la petición, así que
 * un código nunca queda en la URL.
 */
export function StudentPicker({ value, onChange, ...search }: StudentPickerProps) {
  // Tras «Cambiar» (o si la API rechaza al alumno) el buscador vuelve con el foco: el botón que lo
  // tenía ya no existe. La primera vez no, para no saltar al campo al abrir la página.
  const [picked, setPicked] = useState(false);
  if (value && !picked) setPicked(true);

  if (value) {
    return (
      <div className="border-border flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
        <div className="flex min-w-0 flex-col">
          <p className="font-medium break-words">{value.name}</p>
          <p className="text-muted-foreground text-sm break-all">
            <span className="font-mono">{value.publicId}</span> · {value.email}
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => onChange(null)}>
          Cambiar
        </Button>
      </div>
    );
  }
  return <SearchBox onPick={onChange} autoFocus={picked} {...search} />;
}

function SearchBox({
  onPick,
  label,
  inputRef,
  errorId,
  invalid,
  autoFocus,
}: Omit<StudentPickerProps, "value" | "onChange"> & {
  onPick: (s: StudentOption) => void;
  autoFocus: boolean;
}) {
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(text), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const results = useStudentSearch(q);
  // Lo escrito manda: al borrar hasta 1 letra no se ve «Buscando…» mientras pasa la espera.
  const tooShort = text.trim().length < MIN_STUDENT_QUERY;
  const stale = text.trim() !== q.trim() || results.isPlaceholderData;
  const items = results.data?.items ?? [];
  const more = results.data ? results.data.total - items.length : 0;

  return (
    <Command
      label={label}
      shouldFilter={false}
      loop
      className="gap-2 overflow-visible rounded-none! bg-transparent p-0"
    >
      <CommandInput
        ref={inputRef}
        autoFocus={autoFocus}
        value={text}
        onValueChange={setText}
        placeholder="Nombre, correo, ID o código"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        aria-invalid={invalid ? true : undefined}
        aria-describedby={invalid ? errorId : undefined}
      />
      <p className="text-muted-foreground min-h-5 text-sm" role="status">
        {tooShort ? (
          "Escribe al menos 2 letras."
        ) : results.isFetching || stale ? (
          <span className="inline-flex items-center gap-1.5">
            <LoaderCircle className="size-4 motion-safe:animate-spin" aria-hidden />
            Buscando…
          </span>
        ) : results.data && items.length === 0 ? (
          "No encontramos alumnos con esa búsqueda."
        ) : more > 0 ? (
          `Hay ${more} más con esa búsqueda: escribe más del nombre, el correo o el ID.`
        ) : null}
      </p>
      {results.isError && !tooShort ? (
        <div className="flex flex-col items-start gap-2" role="alert">
          <p className="text-danger text-sm">{errorMessage(results.error)}</p>
          <Button type="button" variant="outline" onClick={() => void results.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : !tooShort && items.length > 0 ? (
        <CommandList
          aria-label="Alumnos"
          aria-busy={stale || undefined}
          className={cn("border-border rounded-lg border p-1", stale && "opacity-60")}
        >
          {items.map((student) => (
            <CommandItem
              key={student.keyId}
              value={student.keyId}
              disabled={stale}
              onSelect={() => onPick(student)}
              className="min-h-11 gap-3 py-2"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-medium">{student.name}</span>
                <span className="text-muted-foreground truncate text-xs">
                  <span className="font-mono">{student.publicId}</span> · {student.email}
                </span>
              </span>
              {student.active ? null : <Badge variant="neutral">Sin acceso</Badge>}
            </CommandItem>
          ))}
        </CommandList>
      ) : null}
    </Command>
  );
}
