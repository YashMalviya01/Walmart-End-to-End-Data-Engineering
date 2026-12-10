import { useMemo, useState } from "react"
import {
  SortableDataTable,
  type DataColumn,
  type SortState,
} from "../arc/sortable-data-table/sortable-data-table"
import { Pagination } from "../arc/pagination/pagination"
import { compareValues } from "../../lib/format"

interface SortablePaginatedTableProps<T extends Record<string, unknown>> {
  rows: T[]
  columns: DataColumn<T>[]
  rowKey: keyof T | ((row: T) => string)
  caption: string
  pageSize?: number
  defaultSort?: SortState
}

export function SortablePaginatedTable<T extends Record<string, unknown>>({
  rows,
  columns,
  rowKey,
  caption,
  pageSize = 10,
  defaultSort,
}: SortablePaginatedTableProps<T>) {
  const [page, setPage] = useState(1)
  const [sort, setSort] = useState<SortState>(
    defaultSort ?? { key: columns[0]?.key ?? "", direction: "desc" },
  )
  const sortedRows = useMemo(() => {
    const direction = sort.direction === "asc" ? 1 : -1
    return [...rows].sort((left, right) => direction * compareValues(left[sort.key], right[sort.key]))
  }, [rows, sort])
  const pageCount = Math.ceil(sortedRows.length / pageSize)
  const visiblePage = pageCount === 0 ? 1 : Math.min(page, pageCount)
  const visibleRows = sortedRows.slice((visiblePage - 1) * pageSize, visiblePage * pageSize)

  return (
    <div className="table-section">
      <div className="table-scroll">
        <SortableDataTable
          rows={visibleRows}
          columns={columns}
          rowKey={rowKey}
          caption={caption}
          defaultSort={sort}
          onSortChange={(nextSort) => {
            setSort(nextSort)
            setPage(1)
          }}
          emptyMessage="No records match the current filters."
        />
      </div>
      <div className="table-footer">
        <span>{formatRows(sortedRows.length)} {sortedRows.length === 1 ? "record" : "records"}</span>
        <Pagination
          page={visiblePage}
          pageCount={pageCount}
          onPageChange={setPage}
          label={`${caption} pages`}
        />
      </div>
    </div>
  )
}

function formatRows(total: number): string {
  return new Intl.NumberFormat("en-US").format(total)
}
