import type { KeyboardEvent, ReactElement, Ref } from "react";

export interface CatalogSearchProps {
  query: string;
  status: string;
  inputRef?: Ref<HTMLInputElement>;
  onQuery: (query: string) => void;
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

function SearchIcon(): ReactElement {
  return (
    <svg className="search-field-icon" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="7" cy="7" r="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10.5 10.5L14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function CatalogSearch(props: CatalogSearchProps): ReactElement {
  const described = props.query.trim().length > 0;
  return (
    <div className="catalog-search search-field">
      <label className="sr-only" htmlFor="catalog-search">Search files</label>
      <div className="search-input-wrap">
        <SearchIcon />
        <input
          id="catalog-search"
          ref={props.inputRef}
          type="search"
          value={props.query}
          placeholder="Search files by name, path, or description"
          autoComplete="off"
          spellCheck={false}
          aria-describedby={described ? "catalog-search-status" : undefined}
          onChange={(event) => { props.onQuery(event.target.value); }}
          onKeyDown={props.onKeyDown}
        />
      </div>
      {described ? (
        <p id="catalog-search-status" className="catalog-search-status" role="status">
          {props.status}
        </p>
      ) : null}
    </div>
  );
}
