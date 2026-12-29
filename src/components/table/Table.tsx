import * as React from 'react'
import useDeepCompareEffect from 'use-deep-compare-effect'
import clsx from 'clsx'
import TableLoader from './table-loader'
import TableEmpty from './table-empty'
import TableMetaHeader from './table-meta-header'
import TableActions from './table-actions'
import sortIcon from '../assets/line-height.svg'
import sortAscIcon from '../assets/sort-asc.svg'
import sortDescIcon from '../assets/sort-desc.svg'
import classes from './styles.module.css'
import {flexRender, useTable} from '@tanstack/react-table'
import {tableFeatureSet, type TableFeatureSet} from './table-features'
import {SVG} from '../svg'
import {TablePagination} from './table-pagination'
import {TableCheckbox} from './table-columns'
import {TableRadio} from './table-columns'
import {TableRowExpander} from './table-columns'
import {TableSubRows} from './table-sub-rows'
import {CHECKBOX_COL_ID, DROPDOWN_COL_ID, EXPANDER_COL_ID, RADIO_COL_ID} from './constants'
import type {
  Column,
  ColumnDef,
  ColumnOrderState,
  ColumnPinningState,
  ColumnVisibilityState,
  ExpandedState,
  Row,
  SortingState,
  Table,
} from '@tanstack/react-table'
import type {FilterConfig, TableCustomColumns} from './types'
import {TableCustomColsVariant} from './table-custom-cols/TableCustomCols'
import {TABLE_ACTION_TYPES} from '../../utils/table'
import {useTableStore} from './store'
import {useDebouncedSearch} from '../../hooks'

export interface TableProps {
  // the table data
  data: any
  // table column definition with column api from tanstack
  columns: any
  /**
   * column for actions dropdown in the last row
   */
  actionsConfig?: {
    isDropdownActions?: boolean
    // menu list for the dropdown
    menuItems?: {
      label: string
      iconSrc?: string
      onClick: any
      filterFn?: any
      disabled?: boolean | ((data: any) => boolean)
    }[]
  }
  // api loading/refetching states
  loaderConfig: {
    text?: string
    isFetching: boolean
    isError: boolean
    errMsg?: string
  }
  /**
   * table search
   */
  searchConfig?: {
    placeholder?: string
    search: string
    /** receives the term once typing pauses for `debounceMs`; an emptied input is sent at once */
    setSearch: any
    /** pause before `setSearch` fires, in ms (default 300) */
    debounceMs?: number
  }
  /**
   * table sorting
   * @param sortBy used for
   */
  sortConfig?: {
    sortBy: string
    setSortBy: any
    sortOrd: 'asc' | 'desc' | ''
    setSortOrd: any
    sortMap: Record<string, string>
  }
  /**
   * table filtering, data comes from an api
   */
  filterConfig?: FilterConfig
  totalText?: string
  /**
   * Row checkbox or radio selection config
   *
   * @param rowIdKey: needed to keep the selected rows when search is being used server side https://tanstack.com/table/v8/docs/guide/row-selection#useful-row-ids
   * @param entityName: singular format of entity name
   */
  rowSelectionConfig?: {
    isCheckbox?: boolean
    isRadio?: boolean
    entityName: string
    actions?: {
      iconSrc: string
      label: string
      onClick: any
    }[]
    setSelectedRows?: React.Dispatch<React.SetStateAction<any>>
    iconSrc?: string
    clearOnSearch?: boolean
    rowIdKey: string
    rowSelection?: {}
    setRowSelection?: React.Dispatch<React.SetStateAction<{}>>
  }
  paginationConfig?: {
    metaData?: {
      total_items: number
      items_on_page: number
      page_no: number
    }
    page: number
    setPage: (page: number) => void
    limit: number
    setLimit: (limit: number) => void
  }
  emptyStateConfig?: {
    title?: string
    desc?: string
    btnText?: string
    onClick?: any
    icon?: string
    customStyle?: React.CSSProperties
  }
  tableStyleConfig?: {
    maxHeight?: string
    stickyIds?: string[]
  }
  /**
   * custom columns
   */
  customColumnConfig?: {
    description?: string
    columns?: TableCustomColumns
    isPending: boolean
    isError: boolean
    handleSaveColumns: (columns: any) => Promise<void>
    variant?: TableCustomColsVariant
  }
  /**
   * export config (csv)
   */
  exportConfig?: {
    isPending: boolean
    isError: boolean
    handleExport: any
    isLegacy?: boolean
  }
  /**
   * Expandable rows for one-to-many data (an order and its items, an invoice and
   * its lines). An expanded parent reveals a nested table with its OWN header
   * row, because the two grains describe different things: an order has a date
   * and a total, an item has a serial number and a delivery status. Sharing one
   * header would force every child field into a column defined for its parent.
   *
   * Opt-in: without this config the table behaves exactly as before — no
   * expander column, no expanded row model.
   *
   * @param getRows returns a row's children, or undefined/[] when it has none
   *   (rows with no children render no toggle rather than an inert one).
   * @param columns column defs for the nested table, written against the child
   *   shape. Independent of the parent's columns and of the custom-column picker.
   * @param content custom expanded content when a child table is not the right
   *   presentation (for example, a compact item-card list).
   * @param expandMode 'single' collapses the previous expanded row before
   *   opening the next; the default 'multiple' preserves existing behaviour.
   * @param entityName singular noun for the toggle's aria-label, e.g. 'order'.
   * @param caption optional heading above the nested table, e.g. 'Order items'.
   */
  expansionConfig?: {
    getRows: (row: any) => any[] | undefined
    columns?: ColumnDef<any, any>[]
    entityName?: string
    caption?: string
    content?: (row: any) => React.ReactNode
    expandMode?: 'multiple' | 'single'
  }
  customActionItems?: React.ReactElement[]
  visibilityConfig?: {
    columnVisibility: ColumnVisibilityState
    setColumnVisibility: React.Dispatch<React.SetStateAction<ColumnVisibilityState>>
  }
  pinningConfig?: {
    columnPinning: ColumnPinningState
    setColumnPinning: React.Dispatch<React.SetStateAction<ColumnPinningState>>
  }
}

// todo
// * handle undefined filter (while loading)
// * use deferred while value when data is being re-fetched for total row count flickering issue
// * figure out clearing of row selection after overlay closes
// * sync all the table states with url (automatic reset state in table when route changes (or sync filter with url) (p1))
// * empty state center aligned

export function Table({
  data,
  loaderConfig,
  columns,
  filterConfig,
  sortConfig,
  rowSelectionConfig = {
    isCheckbox: false,
    isRadio: false,
    clearOnSearch: true,
    entityName: '',
    rowIdKey: 'id',
  },
  actionsConfig = {
    isDropdownActions: false,
  },
  searchConfig,
  totalText,
  paginationConfig,
  emptyStateConfig,

  tableStyleConfig,
  customColumnConfig,
  exportConfig,
  expansionConfig,
  customActionItems,
  visibilityConfig,
  pinningConfig,
}: TableProps) {
  const initialRenderRef = React.useRef(true)
  const [sorting, setSorting] = React.useState<SortingState>([])
  // used for checkbox visibility
  const [columnVisibility, setColumnVisibility] = React.useState<ColumnVisibilityState>({})
  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>([])
  const [columnPinning, setColumnPinning] = React.useState<ColumnPinningState>({
    start: tableStyleConfig?.stickyIds
      ? [RADIO_COL_ID, CHECKBOX_COL_ID, EXPANDER_COL_ID, ...tableStyleConfig?.stickyIds]
      : [RADIO_COL_ID, CHECKBOX_COL_ID, EXPANDER_COL_ID],
    end: [DROPDOWN_COL_ID],
  })
  const [expanded, setExpanded] = React.useState<ExpandedState>({})

  const handleExpandedChange = (updater: React.SetStateAction<ExpandedState>) => {
    if (expansionConfig?.expandMode !== 'single') {
      setExpanded(updater)
      return
    }

    setExpanded(current => {
      const next = typeof updater === 'function' ? updater(current) : updater
      if (next === true) return next

      const currentRows = current === true ? {} : current
      const newlyExpandedId = Object.keys(next).find(rowId => next[rowId] && !currentRows[rowId])
      const expandedId = newlyExpandedId ?? Object.keys(next).find(rowId => next[rowId])

      return expandedId ? {[expandedId]: true} : {}
    })
  }

  const [rowSelection, setRowSelection] = React.useState({})

  // the search input's text lives here, above the error-conditional header, so a term still
  // waiting on its debounce survives the header unmounting; setSearch fires once typing pauses
  const tableSearch = useDebouncedSearch(
    searchConfig?.search,
    searchConfig?.setSearch,
    searchConfig?.debounceMs,
  )

  // account for search state here itself
  const isEmpty = !loaderConfig.isFetching && !loaderConfig.isError && !data.length

  const {isCheckbox, isRadio, setSelectedRows} = rowSelectionConfig

  const resetTableStore = useTableStore(state => state.resetAllFilters)

  // Add cleanup effect that handles both internal and external state
  React.useEffect(() => {
    return () => {
      // Reset filters (internal and external)
      filterConfig?.filterDispatch?.({type: TABLE_ACTION_TYPES.RESET_ALL, payload: null})
      resetTableStore(filterConfig?.filterReset)

      // Reset external states
      if (searchConfig?.setSearch) {
        searchConfig.setSearch('')
      }

      if (sortConfig) {
        sortConfig.setSortBy('')
        sortConfig.setSortOrd('')
      }

      if (paginationConfig) {
        paginationConfig.setPage(0)
        paginationConfig.setLimit(25)
      }

      // ! might have to readd
      // if (rowSelectionConfig) {
      //   rowSelectionConfig.setSelectedRows?.([])
      //   rowSelectionConfig.setRowSelection?.({})
      // }
    }
  }, [])

  useDeepCompareEffect(() => {
    if (!sortConfig) return

    const {setSortOrd, setSortBy, sortMap} = sortConfig
    if (!sorting.length) {
      setSortBy('')
      setSortOrd('')
      return
    }
    setSortBy(sortMap[sorting[0].id])
    setSortOrd(sorting[0].desc ? 'desc' : 'asc')
  }, [sorting])

  React.useEffect(() => {
    if (!sortConfig || !initialRenderRef.current) return

    const {sortBy, sortOrd} = sortConfig

    if (sortBy && sortOrd) {
      setSorting([
        {
          id: sortBy,
          desc: sortOrd === 'desc',
        },
      ])
    }
    initialRenderRef.current = false
  }, [sortConfig])

  useDeepCompareEffect(() => {
    if (!sortConfig) return

    const {setSortOrd, setSortBy, sortMap} = sortConfig

    // When sorting is removed, explicitly set to neutral state
    if (!sorting.length) {
      setSortBy('')
      setSortOrd('')
      return
    }

    // When sorting is applied
    const id = sorting[0].id
    const mappedId = sortMap[id] || id
    setSortBy(mappedId)
    setSortOrd(sorting[0].desc ? 'desc' : 'asc')
  }, [sorting])

  useDeepCompareEffect(() => {
    if (!rowSelectionConfig || !setSelectedRows) return
    const rows = table.getSelectedRowModel().rows.map(row => row.original)
    setSelectedRows([...rows])
  }, [rowSelectionConfig?.rowSelection, rowSelection])

  const _columns = [
    {
      id: CHECKBOX_COL_ID,
      header: (props: any) => (
        <TableCheckbox
          {...{
            checked: props.table.getIsAllRowsSelected(),
            indeterminate:
              props.table.getIsSomeRowsSelected() && !props.table.getIsAllRowsSelected(),
            onChange: props.table.getToggleAllRowsSelectedHandler(),
            row: props.header,
            isHeader: true,
          }}
        />
      ),
      cell: ({row}: {row: any}) => (
        <TableCheckbox
          {...{
            checked: row.getIsSelected(),
            disabled: !row.getCanSelect(),
            indeterminate: row.getIsSomeSelected(),
            onChange: row.getToggleSelectedHandler(),
            row,
          }}
        />
      ),
      size: 40,
      enablePinning: false,
    },
    {
      id: EXPANDER_COL_ID,
      header: '',
      cell: ({row}: {row: any}) => (
        <TableRowExpander row={row} entityName={expansionConfig?.entityName} />
      ),
      size: 40,
      enablePinning: false,
      enableSorting: false,
    },
    {
      id: RADIO_COL_ID,
      cell: ({row}: {row: any}) => (
        <TableRadio
          {...{
            checked: row.getIsSelected(),
            disabled: !row.getCanSelect(),
            indeterminate: row.getIsSomeSelected(),
            onChange: row.getToggleSelectedHandler(),

            row,
          }}
        />
      ),
      size: 40,
    },
    ...columns,
    ...(!!Object.values(rowSelection).length
      ? []
      : [
          {
            id: DROPDOWN_COL_ID,
            cell: (props: any) => (
              <TableActions actionsConfig={actionsConfig} data={props.row.original} />
            ),
            header: 'Actions',
            size: 70,
            enablePinning: true,
          },
        ]),
  ]

  const table = useTable({
    features: tableFeatureSet,
    data,
    columns: _columns,
    state: {
      sorting,
      columnVisibility: visibilityConfig?.columnVisibility || columnVisibility,
      columnOrder,
      rowSelection: rowSelectionConfig?.rowSelection || rowSelection,
      columnPinning: pinningConfig?.columnPinning || columnPinning,
      expanded,
    },
    manualSorting: true,
    onSortingChange: setSorting,
    onColumnVisibilityChange: visibilityConfig?.setColumnVisibility || setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onColumnPinningChange: pinningConfig?.setColumnPinning || setColumnPinning,
    onRowSelectionChange: rowSelectionConfig?.setRowSelection || setRowSelection,
    onExpandedChange: handleExpandedChange,
    enableRowSelection: true,
    // v9 turns getToggleSelectedHandler() into a shift-range handler by default. This
    // table's checkbox column has never done range selection, and enabling it silently
    // would change what a shift-click does to a customer's selection.
    enableRowRangeSelection: false,
    enableMultiRowSelection: isRadio ? false : true,
    ...(expansionConfig
      ? {
          // Children live in their own nested table rather than in the parent's
          // row model, so expandability is declared per row instead of derived
          // from subRows.
          getRowCanExpand: (row: Row<TableFeatureSet, any>) =>
            !!expansionConfig.getRows(row.original)?.length,
        }
      : {}),
    defaultColumn: {
      size: Number.MAX_SAFE_INTEGER,
      enablePinning: false,
      enableSorting: true,
      sortDescFirst: true,
    },
    getRowId: rowSelectionConfig?.rowIdKey
      ? (row: any, index: number) => `${row[rowSelectionConfig?.rowIdKey as string] ?? index}`
      : undefined,
  })

  const visibleCols = table.getVisibleFlatColumns().length || 2

  React.useLayoutEffect(() => {
    if (isCheckbox && isRadio)
      throw new Error(
        'Charizard<Table>: Can not use both checkbox and radio columns, please use only one',
      )
  }, [])

  // hide checkbox column
  React.useLayoutEffect(() => {
    if (isCheckbox) return
    table.getColumn(CHECKBOX_COL_ID)?.toggleVisibility(false)
  }, [])

  // hide checkbox column
  React.useLayoutEffect(() => {
    if (isRadio) return
    table.getColumn(RADIO_COL_ID)?.toggleVisibility(false)
  }, [])

  // hide actions dropdown column
  React.useLayoutEffect(() => {
    if (actionsConfig.isDropdownActions) return
    table.getColumn(DROPDOWN_COL_ID)?.toggleVisibility(false)
  }, [])

  // hide the expander column unless the consumer opted into expandable rows
  React.useLayoutEffect(() => {
    if (expansionConfig) return
    table.getColumn(EXPANDER_COL_ID)?.toggleVisibility(false)
  }, [])

  React.useEffect(() => {
    if (!rowSelectionConfig?.clearOnSearch) return
    setRowSelection({})
  }, [searchConfig?.search])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '15px',
      }}
    >
      <div className={classes.box}>
        {!loaderConfig.isError && (
          <TableMetaHeader
            rowSelectionConfig={rowSelectionConfig}
            searchConfig={searchConfig}
            tableSearch={tableSearch}
            totalText={totalText}
            rowSelection={rowSelectionConfig?.rowSelection || rowSelection}
            setRowSelection={rowSelectionConfig?.setRowSelection || setRowSelection}
            filterConfig={filterConfig}
            customColumnConfig={customColumnConfig}
            exportConfig={exportConfig}
            table={table}
            isCheckbox={isCheckbox}
            isDropdownActions={actionsConfig.isDropdownActions}
            customActionItems={customActionItems}
          />
        )}
        <TableComp
          table={table}
          isCheckbox={isCheckbox}
          isRadio={isRadio}
          loaderConfig={loaderConfig}
          isEmpty={isEmpty}
          emptyStateConfig={emptyStateConfig}
          tableStyleConfig={tableStyleConfig}
          visibleCols={visibleCols}
          expansionConfig={expansionConfig}
        />
      </div>
      {typeof paginationConfig === 'object' && !!paginationConfig.metaData && (
        <TablePagination paginationConfig={paginationConfig} />
      )}
    </div>
  )
}

function TableComp({
  table,
  isCheckbox,
  isRadio,
  loaderConfig,
  emptyStateConfig,
  tableStyleConfig,
  isEmpty,
  visibleCols,
  expansionConfig,
}: {
  table: Table<TableFeatureSet, any>
  isCheckbox?: boolean
  isRadio?: boolean
  loaderConfig: TableProps['loaderConfig']
  emptyStateConfig: TableProps['emptyStateConfig']
  tableStyleConfig: TableProps['tableStyleConfig']
  isEmpty: boolean
  visibleCols: number
  expansionConfig: TableProps['expansionConfig']
}) {
  const [showLeftShadow, setShowLeftShadow] = React.useState(false)
  const [showRightShadow, setShowRightShadow] = React.useState(false)
  const tableContainerRef = React.useRef(null)

  const handleScroll = () => {
    if (tableContainerRef.current) {
      const {scrollLeft, scrollWidth, clientWidth} = tableContainerRef.current
      setShowLeftShadow(scrollLeft > 0)
      setShowRightShadow(scrollWidth > clientWidth && scrollLeft < scrollWidth - clientWidth)
    }
  }

  return (
    <div
      className={classes.tableScrollContainer}
      id="zap-table-scroll-container"
      style={{overflowY: 'scroll', maxHeight: tableStyleConfig?.maxHeight}}
      ref={tableContainerRef}
      onScroll={handleScroll}
    >
      <table className={classes.table}>
        <thead className={classes.tableHead}>
          {table.getHeaderGroups().map(headerGroup => (
            <tr key={headerGroup.id} className={classes.tableRow}>
              {headerGroup.headers.map((header, idx, _headers) => {
                let isNextToPinnedCol = false
                if (tableStyleConfig?.stickyIds?.length) {
                  if (tableStyleConfig.stickyIds.includes(_headers[idx - 1]?.id))
                    isNextToPinnedCol = true
                }
                return (
                  <th
                    key={header.id}
                    colSpan={header.colSpan}
                    className={clsx(
                      classes.tableHeader,
                      header.column.getCanSort() && classes.tableHeaderSort,
                      'zap-content-medium',
                    )}
                    style={{
                      width:
                        header.getSize() === Number.MAX_SAFE_INTEGER ? 'auto' : header.getSize(),
                      paddingRight: header.id === DROPDOWN_COL_ID ? '10px' : undefined,
                      paddingLeft:
                        header.index === 0 &&
                        header.id !== CHECKBOX_COL_ID &&
                        header.id !== RADIO_COL_ID
                          ? '10px'
                          : isNextToPinnedCol
                            ? '15px'
                            : undefined,

                      ...getCommonPinningStyles(
                        header.column,
                        showLeftShadow,
                        showRightShadow,
                        true,
                      ),
                    }}
                  >
                    {header.isPlaceholder ? null : (
                      <div
                        {...{
                          onClick: loaderConfig?.isFetching
                            ? undefined
                            : header.column.getToggleSortingHandler(),
                          style: {
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: header.id === DROPDOWN_COL_ID ? 'center' : undefined,
                            cursor: loaderConfig?.isFetching ? 'not-allowed' : undefined,
                          },
                        }}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {{
                          asc: (
                            <SVG path={sortAscIcon} spanClassName={classes.tableHeaderSortSpan} />
                          ),
                          desc: (
                            <SVG path={sortDescIcon} spanClassName={classes.tableHeaderSortSpan} />
                          ),
                          false: header.column.getCanSort() ? (
                            <SVG
                              path={sortIcon}
                              spanClassName={classes.tableHeaderSortSpan}
                              svgClassName={classes.tableHeaderSort}
                            />
                          ) : null,
                        }[header.column.getIsSorted() as string] ?? null}
                      </div>
                    )}
                  </th>
                )
              })}
            </tr>
          ))}
        </thead>

        {loaderConfig.isFetching ? (
          <TableLoader text={loaderConfig.text} isError={loaderConfig.isError} />
        ) : isEmpty ? (
          <TableEmpty emptyStateConfig={emptyStateConfig} visibleCols={visibleCols} />
        ) : (
          <tbody className={classes.tableBody}>
            {table.getRowModel().rows.map((row, idx, _rows) => {
              return (
                <React.Fragment key={row.id}>
                  <tr
                    className={clsx(
                      classes.tableRow,
                      row.getIsExpanded() && classes.tableRowExpanded,
                    )}
                  >
                    {row.getVisibleCells().map((cell, idx2, cells) => {
                      const isSelectionCell =
                        (isCheckbox || isRadio) &&
                        (cell.id === `${idx}_${RADIO_COL_ID}` ||
                          cell.id === `${idx}_${CHECKBOX_COL_ID}`)

                      let isPrevPinned = false
                      if (tableStyleConfig?.stickyIds?.length) {
                        isPrevPinned = cells[idx2 - 1]?.column.getCanPin()
                      }

                      return (
                        <td
                          key={cell.id}
                          className={clsx(
                            classes.tableData,
                            (isCheckbox || isRadio) && classes.tableDataWithSelection,
                            'zap-content-regular',
                          )}
                          style={{
                            width:
                              cell.column.getSize() === Number.MAX_SAFE_INTEGER
                                ? 'auto'
                                : cell.column.getSize(),
                            verticalAlign: isSelectionCell ? 'middle' : undefined,
                            paddingLeft: isPrevPinned ? '15px' : undefined,
                            ...getCommonPinningStyles(
                              cell.column,
                              showLeftShadow,
                              showRightShadow,
                            ),
                          }}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      )
                    })}
                  </tr>

                  {/* An expanded row hands its full width to the children's own
                      table, inset under the parent they belong to. */}
                  {expansionConfig && row.getIsExpanded() && (
                    <tr className={classes.subTableRow}>
                      <td className={classes.subTableCell} colSpan={row.getVisibleCells().length}>
                        {expansionConfig.content ? (
                          expansionConfig.content(row.original)
                        ) : (
                          <TableSubRows
                            columns={expansionConfig.columns ?? []}
                            data={expansionConfig.getRows(row.original) ?? []}
                            caption={expansionConfig.caption}
                            parent={row.original}
                          />
                        )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
          </tbody>
        )}

        {loaderConfig.isError && (
          <tbody style={{height: '200px'}}>
            <tr>
              <td colSpan={visibleCols} style={{textAlign: 'center'}}>
                {loaderConfig.errMsg || 'Error getting data, please try again later.'}
              </td>
            </tr>
          </tbody>
        )}
      </table>
    </div>
  )
}

const getCommonPinningStyles = (
  column: Column<TableFeatureSet, any, any>,
  showLeftShadow: boolean,
  showRightShadow: boolean,
  isHeader?: boolean,
): React.CSSProperties => {
  const isPinned = column.getIsPinned()
  const isLastLeftPinnedColumn = isPinned === 'start' && column.getIsLastColumn('start')
  const isFirstRightPinnedColumn = isPinned === 'end' && column.getIsFirstColumn('end')

  const leftShadow = 'drop-shadow(2px 0px 2px rgba(0, 0, 0, 0.07))'
  const rightShadow = 'drop-shadow(-2px 0px 2px rgba(0, 0, 0, 0.07))'

  return {
    filter:
      isLastLeftPinnedColumn && showLeftShadow
        ? leftShadow
        : isFirstRightPinnedColumn && showRightShadow
          ? rightShadow
          : undefined,
    left: isPinned === 'start' ? `${column.getStart('start') - 1}px` : undefined,
    right: isPinned === 'end' ? `${column.getAfter('end')}px` : undefined,
    position: isPinned ? 'sticky' : undefined,
    zIndex: isPinned ? 2 : 0,
    backgroundColor: isHeader ? `var(--fill-highlight)` : '#ffffff',
    marginRight: isLastLeftPinnedColumn ? '20px' : undefined,
  }
}
