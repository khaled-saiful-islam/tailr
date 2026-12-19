/** A YAML list: a key, then items with a title and a few fields. */
import { Fragment } from "react";
import { depth } from "./lib";
import { Blank, Nums, Tok } from "./shared";

export interface YamlItem {
  key: string;
  title: string;
  rows: [string, string | number | null | undefined][];
}

export function YamlList({
  label,
  items,
}: {
  label: string;
  items: YamlItem[];
}) {
  if (!items.length) return null;
  return (
    <>
      <Blank />
      <h3 className="tm-ln tm-ykey">
        <span className="tm-ylabel">
          <span className="tm-p">{label}</span>
          <Tok className="tm-pu">:</Tok>
        </span>
      </h3>
      <ul className="tm-ylist">
        {items.map((item, index) => (
          <li key={`${item.title}-${index}`} className="tm-yitem">
            <p className="tm-ln tm-ytitle" style={depth(1)}>
              <Tok>
                <span className="tm-pu">- </span>
                <span className="tm-p">{item.key}</span>
                <span className="tm-pu">: </span>
              </Tok>
              <span className="tm-yv tm-strong">{item.title}</span>
            </p>
            {item.rows
              .filter(
                ([, value]) =>
                  value !== null && value !== undefined && value !== "",
              )
              .map(([key, value]) => (
                <Fragment key={key}>
                  <span className="tm-ln tm-yrow" style={depth(2)}>
                    <Tok>
                      <span className="tm-p">{key}</span>
                      <span className="tm-pu">: </span>
                    </Tok>
                    <span className="tm-yv">
                      <Nums text={String(value)} />
                    </span>
                  </span>
                </Fragment>
              ))}
          </li>
        ))}
      </ul>
    </>
  );
}
