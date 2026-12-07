import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export interface PreviewData {
  headers: string[];
  rows: string[][];
}

export function PreviewTable({ data, caption }: { data: PreviewData; caption?: string }) {
  if (data.rows.length === 0) {
    return (
      <p className="rounded-md border border-dashed border-border px-4 py-8 text-center text-[12px] text-muted-foreground">
        Nothing to preview.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      <div className="max-h-[300px] overflow-auto rounded-md border border-border scrollbar-thin">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-muted/90 backdrop-blur">
            <TableRow className="hover:bg-transparent">
              {data.headers.map((header) => (
                <TableHead key={header} className="whitespace-nowrap py-2 text-[11px] normal-case">
                  {header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((row, rowIndex) => (
              <TableRow key={rowIndex} className="hover:bg-transparent">
                {row.map((cell, cellIndex) => (
                  <TableCell
                    key={cellIndex}
                    className="max-w-[220px] truncate whitespace-nowrap py-2 text-[12px] text-muted-foreground"
                    title={cell}
                  >
                    {cell || <span className="text-muted-foreground/50">—</span>}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {caption ? <p className="text-[11px] text-muted-foreground">{caption}</p> : null}
    </div>
  );
}
