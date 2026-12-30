import { Typography } from "antd";
import type { ReactNode } from "react";

export function PageHeader({title,subtitle,extra}:{title:string;subtitle?:string;extra?:ReactNode}){
  return <div className="page-heading"><div><Typography.Title level={2} style={{margin:0}}>{title}</Typography.Title>{subtitle&&<p className="muted">{subtitle}</p>}</div><div>{extra}</div></div>;
}
