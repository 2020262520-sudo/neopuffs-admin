import { useEffect,useState } from "react";
import { Alert, Button, Card, Col, Row, Skeleton, Statistic, Space, Tag } from "antd";
import { AuditOutlined, CarOutlined, InboxOutlined, WarningOutlined, ReloadOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { Link } from "react-router-dom";
import { getDashboard,errorMessage } from "./api";
import type { Dashboard as DashboardData, Status } from "./types";
import { statusLabels,statusColors } from "./types";
import { PageHeader } from "./PageHeader";

export function Dashboard(){
  const [data,setData]=useState<DashboardData|null>(null);
  const [error,setError]=useState("");
  const [version,setVersion]=useState(0);
  const [loading,setLoading]=useState(true);
  useEffect(()=>{let alive=true;setLoading(true);setError("");getDashboard().then(d=>{if(alive)setData(d);}).catch(e=>{if(alive)setError(errorMessage(e));}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[version]);
  const cards=[{label:"待核验订单",value:data?.statuses.TOBEVERIFIED??0,icon:<AuditOutlined/>,link:"/verification"},{label:"待发货订单",value:data?.statuses.PENDING??0,icon:<CarOutlined/>,link:"/shipping"},{label:"库存总量",value:data?.totalStock??0,icon:<InboxOutlined/>,link:"/inventory"},{label:"低库存商品",value:data?.lowStock??0,icon:<WarningOutlined/>,link:"/inventory"}];
  const statuses=Object.keys(statusLabels) as Status[];
  return <><PageHeader title="工作台" subtitle="订单处理与库存概况" extra={<Button icon={<ReloadOutlined/>} loading={loading} onClick={()=>setVersion(v=>v+1)}>刷新</Button>}/>
  {error&&<Alert showIcon type="error" message={error} style={{marginBottom:20}}/>}
  {loading&&!data?<Skeleton active/>:data&&<><Row gutter={[16,16]}>{cards.map((c,i)=><Col xs={12} xl={6} key={c.label}><Link to={c.link}><Card className="metric-card"><div className={`metric-icon metric-${i}`}>{c.icon}</div><Statistic title={c.label} value={c.value}/><span className="metric-link">查看详情 <ArrowRightOutlined/></span></Card></Link></Col>)}</Row>
  <Row gutter={[16,16]} style={{marginTop:20}}><Col xs={24} lg={14}><Card title="订单状态分布" extra={<Link to="/orders">全部订单</Link>}>{statuses.map(s=>{const n=data.statuses[s]??0;const total=statuses.reduce((sum,k)=>sum+(data.statuses[k]??0),0);return <div className="bar-row" key={s}><Tag color={statusColors[s]}>{statusLabels[s]}</Tag><div className="bar-track"><div style={{width:`${total?n/total*100:0}%`}}/></div><strong>{n}</strong></div>;})}</Card></Col><Col xs={24} lg={10}><Card title="快捷操作"><Space direction="vertical" size="middle" style={{width:"100%"}}><Link className="quick-link" to="/verification"><AuditOutlined/> 核验付款凭证 <ArrowRightOutlined/></Link><Link className="quick-link" to="/products"><AppstorePlaceholder/> 新增或编辑商品 <ArrowRightOutlined/></Link><Link className="quick-link" to="/inventory"><InboxOutlined/> 库存调整 <ArrowRightOutlined/></Link></Space><div className="stock-note">当前共有 {data.productCount} 件商品资料。低库存阈值：5 件。</div></Card></Col></Row></>}
  </>;
}
function AppstorePlaceholder(){return <InboxOutlined/>;}
