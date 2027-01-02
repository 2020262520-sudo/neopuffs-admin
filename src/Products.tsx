import { getBrands } from "./api";
import type { Brand } from "./types";
import { useEffect,useState } from "react";
import { Alert, Button, Card, Empty, Form, Input, InputNumber, Modal, Select, Space, Table, Tag, App as AntApp, Typography } from "antd";
import { EditOutlined, PlusOutlined, ReloadOutlined, SwapOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { adjustStock, createProduct, errorMessage, getLogs, getProducts, updateProduct } from "./api";
import type { InventoryLog,Page,Product } from "./types";
import { formatMoney,formatDate } from "./types";
import { PageHeader } from "./PageHeader";

type EditFields={brandId?:string|null;title:string;description:string;type:string;srcUrl:string;videoUrl:string;galleryText:string;price:number;rating:number;state:number;specsText:string;flavorText:string;discountAmount:number;discountPercentage:number};
function readArray(value:string,label:string):unknown[]{
  try{const v=JSON.parse(value||"[]");if(!Array.isArray(v))throw new Error();return v;}catch{throw new Error(`${label}必须是 JSON 数组`);}
}
export function Products({inventory=false}:{inventory?:boolean}){
  const {message}=AntApp.useApp();
  const [data,setData]=useState<Page<Product>>({items:[],total:0,page:1,limit:20});
  const [page,setPage]=useState(1),[limit,setLimit]=useState(20),[version,setVersion]=useState(0);
  const [q,setQ]=useState(""),[low,setLow]=useState(false),[error,setError]=useState(""),[loading,setLoading]=useState(true);
  const [editing,setEditing]=useState<Product|null|undefined>(undefined),[adjusting,setAdjusting]=useState<Product|null>(null);
  const [busy,setBusy]=useState(false),[modalError,setModalError]=useState("");
  const [form]=Form.useForm<EditFields>();
  const [brandFilter,setBrandFilter] =
      useState<string|undefined>(undefined);

  const [brands,setBrands]=useState<Brand[]>([]);
  const [brandsLoading,setBrandsLoading]=useState(true);
  const [brandsError,setBrandsError]=useState("");

  useEffect(()=>{
    let active=true;

    getBrands()
      .then(data=>{if(active)setBrands(data);})
      .catch(e=>{if(active)setBrandsError(errorMessage(e));})
      .finally(()=>{if(active)setBrandsLoading(false);});

    return ()=>{active=false;};
  },[]);
  const [stockForm]=Form.useForm<{quantity:number;remark:string}>();
  useEffect(()=>{let alive=true;setLoading(true);setError("");getProducts(page,limit,q,low,brandFilter).then(d=>{if(alive)setData(d);}).catch(e=>{if(alive){setError(errorMessage(e));setData({items:[],total:0,page,limit});}}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[page,limit,q,low,version,brandFilter]);
  function openEdit(p:Product|null){
    setEditing(p);setModalError("");
    const discount=(p?.discount??{}) as {amount?:number;percentage?:number};
    form.setFieldsValue({brandId:p?.brandId??null,title:p?.title??"",description:p?.description??"",type:p?.type??"",srcUrl:p?.srcUrl??"",videoUrl:p?.videoUrl??"未填写视频",galleryText:p?.gallery?.join("\n")??"",price:p?.price??0,rating:p?.rating??0,state:p?.state??0,specsText:JSON.stringify(p?.specs??[],null,2),flavorText:JSON.stringify(p?.flavor??[],null,2),discountAmount:discount.amount??0,discountPercentage:discount.percentage??0});
  }
  async function save(values:EditFields){
    if(busy)return;

    if(brandsLoading || brandsError){
      setModalError("品牌列表尚未正常加载，请刷新后重试");
      return;
    }

    setBusy(true);setModalError("");
    try{
      const {galleryText,specsText,flavorText,discountAmount,discountPercentage,...rest}=values;
      const input={...rest,brandId:values.brandId??null,title:rest.title.trim(),description:rest.description.trim(),type:rest.type.trim(),srcUrl:rest.srcUrl.trim(),videoUrl:rest.videoUrl.trim(),gallery:galleryText.split("\n").map(s=>s.trim()).filter(Boolean),specs:readArray(specsText,"规格"),flavor:readArray(flavorText,"属性"),discount:{amount:discountAmount??0,percentage:discountPercentage??0}};
      if(input.gallery.length<2)throw new Error("至少填写两张详情图片地址，以兼容现有商城");
      if(editing)await updateProduct(editing.id,input);else await createProduct(input);
      setEditing(undefined);setVersion(v=>v+1);message.success("商品已保存");
    }catch(e){setModalError(errorMessage(e));}finally{setBusy(false);}
  }
  async function saveStock(values:{quantity:number;remark:string}){
    if(!adjusting||busy)return;setBusy(true);setModalError("");
    try{if(!Number.isInteger(values.quantity)||values.quantity===0)throw new Error("请输入非零整数，正数入库、负数出库");await adjustStock(adjusting.id,values.quantity,values.remark.trim());setAdjusting(null);setVersion(v=>v+1);message.success("库存已调整");}catch(e){setModalError(errorMessage(e));}finally{setBusy(false);}
  }
  const columns:ColumnsType<Product>=[
    {title:"商品",dataIndex:"title",width:280,render:(title:string,p)=><div className="product-cell"><div className="product-letter">{title.slice(0,1)}</div><div><strong>{title}</strong><div className="muted small">{p.type}</div></div></div>},
    {
      title:"所属品牌",
      dataIndex:"brandId",
      width:150,
      render:(_,product)=>(
        <Tag>
          {product.brand?.name
            || brands.find(b=>b.id===product.brandId)?.name
            || (product.brandId?"未知品牌":"未归类")}
        </Tag>
      )
    },
    {title:"价格",dataIndex:"price",width:100,render:v=>formatMoney(v)},
    {title:"分类 state",dataIndex:"state",width:100,render:v=><Tag>{v}</Tag>},
    {title:"当前库存",dataIndex:"stock",width:120,render:(v:number)=><Tag color={v<=5?"volcano":"success"}>{v}</Tag>},
    {title:"操作",width:150,fixed:"right",render:(_,p)=><Space>{!inventory&&<Button size="small" icon={<EditOutlined/>} onClick={()=>openEdit(p)}>编辑</Button>}<Button type={inventory?"primary":"default"} size="small" icon={<SwapOutlined/>} onClick={()=>{setAdjusting(p);setModalError("");stockForm.setFieldsValue({quantity:1,remark:""});}}>库存</Button></Space>},
  ];
  return <><PageHeader title={inventory?"库存管理":"商品管理"} subtitle={inventory?"手工库存台账：正数入库、负数出库，变更自动记录。":"新增、编辑商品资料，查看当前库存。"} extra={<Space><Button icon={<ReloadOutlined/>} loading={loading} onClick={()=>setVersion(v=>v+1)}>刷新</Button>{!inventory&&<Button type="primary" icon={<PlusOutlined/>} onClick={()=>openEdit(null)}>新增商品</Button>}</Space>}/>
    {inventory&&<Alert type="info" showIcon message="库存台账暂不与商城订单自动扣减关联。" style={{marginBottom:16}}/>}
    <Card className="data-card"><div className="table-toolbar"><Space wrap><Input.Search allowClear placeholder="搜索商品名称或类型" onSearch={value=>{setQ(value.trim());setPage(1);}} style={{width:230}}/><Select
        showSearch
        allowClear
        value={brandFilter}
        loading={brandsLoading}
        placeholder="全部品牌"
        optionFilterProp="label"
        style={{width:180}}
        onChange={value=>{
          setBrandFilter(value);
          setPage(1);
        }}
        options={brands.map(brand=>({
          value:brand.id,
          label:brand.name
            +(brand.nameEn?" / "+brand.nameEn:"")
            +(!brand.enabled?"（已停用）":""),
        }))}
      />
      <Select value={low?"low":"all"} onChange={v=>{setLow(v==="low");setPage(1);}} options={[{value:"all",label:"全部库存"},{value:"low",label:"低库存（≤5）"}]} style={{width:150}}/><span className="muted">共 {data.total} 件</span></Space></div>{error&&<Alert showIcon type="error" message={error} style={{marginBottom:16}}/>}<Table rowKey="id" columns={columns} dataSource={data.items} loading={loading} scroll={{x:1000}} pagination={{current:page,pageSize:limit,total:data.total,showSizeChanger:true,pageSizeOptions:[10,20,50],onChange:(p,l)=>{setPage(l!==limit?1:p);setLimit(l);}}} locale={{emptyText:<Empty description="暂无商品"/>}}/></Card>
    <Modal title={editing?"编辑商品":"新增商品"} open={editing!==undefined} onCancel={()=>{if(!busy)setEditing(undefined);}} onOk={()=>form.submit()} okText="保存商品" confirmLoading={busy} maskClosable={!busy} closable={!busy} width={720} forceRender>
      {modalError&&editing!==undefined&&<Alert type="error" showIcon message={modalError} style={{marginBottom:16}}/>}
      <Form form={form} layout="vertical" onFinish={save} className="product-form">
        <div className="form-grid"><Form.Item name="title" label="商品名称" rules={[{required:true,min:2,max:255,whitespace:true}]}><Input/></Form.Item><Form.Item name="type" label="商品类型" rules={[{required:true,min:2,max:255,whitespace:true}]}><Input/></Form.Item></div>
        <Form.Item
          name="brandId"
          label="所属品牌"
          extra="选择品牌后，该商品将归入商城对应品牌目录。"
        >
          <Select
            showSearch
            allowClear
            loading={brandsLoading}
            disabled={!!brandsError}
            optionFilterProp="label"
            placeholder="搜索并选择品牌"
            options={brands.map(brand=>({
              value:brand.id,
              label:[brand.name,brand.nameEn].filter(Boolean).join(" "),
              disabled:!brand.enabled,
            }))}
          />
        </Form.Item>

        {brandsError&&<Alert type="warning" showIcon message={brandsError}/>}

        <Form.Item name="description" label="商品描述" rules={[{required:true,min:2,max:255,whitespace:true}]}><Input.TextArea rows={3} maxLength={255} showCount/></Form.Item>
        <div className="form-grid"><Form.Item name="price" label="售价（元）" rules={[{required:true}]}><InputNumber min={0} max={99999999} precision={2} style={{width:"100%"}}/></Form.Item><Form.Item name="state" label="分类 state" rules={[{required:true}]}><Select options={[0,1,2,3].map(value=>({value,label:`分类 ${value}`}))}/></Form.Item><Form.Item name="rating" label="评分" rules={[{required:true}]}><InputNumber min={0} max={5} step={0.1} style={{width:"100%"}}/></Form.Item><Form.Item name="videoUrl" label="视频地址" rules={[{required:true,min:2,max:255}]}><Input/></Form.Item></div>
        <Form.Item name="srcUrl" label="主图地址" rules={[{required:true,min:2,max:255}]}><Input placeholder="https://..."/></Form.Item>
        <Form.Item name="galleryText" label="详情图地址（每行一个，至少两张）" rules={[{required:true}]}><Input.TextArea rows={3}/></Form.Item>
        <div className="form-grid"><Form.Item name="discountAmount" label="优惠金额"><InputNumber min={0} precision={2} style={{width:"100%"}}/></Form.Item><Form.Item name="discountPercentage" label="优惠比例（%）"><InputNumber min={0} max={100} style={{width:"100%"}}/></Form.Item></div>
        <Form.Item name="specsText" label="规格 JSON"><Input.TextArea rows={3} placeholder='[{"label":"规格","value":"默认"}]'/></Form.Item>
        <Form.Item name="flavorText" label="属性 JSON"><Input.TextArea rows={3} placeholder='[{"name":"属性","value":"默认"}]'/></Form.Item>
        <Typography.Text type="secondary">新增商品库存默认为 0，保存后请在库存管理中登记入库。</Typography.Text>
      </Form>
    </Modal>
    <Modal title="库存调整" open={!!adjusting} onCancel={()=>{if(!busy)setAdjusting(null);}} onOk={()=>stockForm.submit()} okText="确认调整" confirmLoading={busy} maskClosable={!busy} closable={!busy} forceRender>
      {adjusting&&<p><strong>{adjusting.title}</strong> · 当前库存 {adjusting.stock}</p>}
      {modalError&&adjusting&&<Alert type="error" showIcon message={modalError} style={{marginBottom:16}}/>}
      <Form form={stockForm} layout="vertical" onFinish={saveStock}><Form.Item name="quantity" label="变动数量（正数入库，负数出库）" rules={[{required:true}]}><InputNumber precision={0} min={-1000000} max={1000000} style={{width:"100%"}}/></Form.Item><Form.Item name="remark" label="调整原因" rules={[{required:true,whitespace:true,max:200}]}><Input.TextArea rows={3} maxLength={200}/></Form.Item></Form>
    </Modal>
  </>;
}

export function InventoryLogs(){
  const [data,setData]=useState<Page<InventoryLog>>({items:[],total:0,page:1,limit:20});
  const [page,setPage]=useState(1),[limit,setLimit]=useState(20),[version,setVersion]=useState(0),[loading,setLoading]=useState(true),[error,setError]=useState("");
  useEffect(()=>{let alive=true;setLoading(true);setError("");getLogs(page,limit).then(d=>{if(alive)setData(d);}).catch(e=>{if(alive){setError(errorMessage(e));setData({items:[],total:0,page,limit});}}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[page,limit,version]);
  const columns:ColumnsType<InventoryLog>=[{title:"商品",dataIndex:"productTitle",width:180},{title:"变动数量",dataIndex:"quantity",width:100,render:(v:number)=><Tag color={v>0?"green":"volcano"}>{v>0?"+":""}{v}</Tag>},{title:"变动前",dataIndex:"beforeStock",width:85},{title:"变动后",dataIndex:"afterStock",width:85},{title:"原因",dataIndex:"remark",width:200},{title:"操作时间",dataIndex:"createdAt",width:170,render:formatDate},{title:"操作人 ID",dataIndex:"operatorId",width:210,render:id=><Typography.Text copyable ellipsis>{id}</Typography.Text>}];
  return <><PageHeader title="库存流水" subtitle="每次入库、出库和调整均保留记录。" extra={<Button loading={loading} icon={<ReloadOutlined/>} onClick={()=>setVersion(v=>v+1)}>刷新</Button>}/><Card className="data-card">{error&&<Alert type="error" message={error} showIcon/>}<Table rowKey="id" columns={columns} dataSource={data.items} loading={loading} scroll={{x:1050}} pagination={{current:page,pageSize:limit,total:data.total,showSizeChanger:true,pageSizeOptions:[10,20,50],onChange:(p,l)=>{setPage(l!==limit?1:p);setLimit(l);}}}/></Card></>;
}
