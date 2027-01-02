import { OrderLogisticsButton } from "./OrderLogisticsButton";
import { CopyAddressButton } from "./CopyAddressButton";
import { DispatchModal } from "./DispatchModal";
import { Dropdown } from "antd";
import { DownOutlined } from "@ant-design/icons";
import { useEffect, useState } from "react";
import { Alert, Button, Card, Checkbox, Descriptions, Drawer, Empty, Form, Image, Input, Modal, Select, Space, Spin, Table, Tag, Typography, App as AntApp } from "antd";
import { ReloadOutlined, EyeOutlined, CheckCircleOutlined, CarOutlined } from "@ant-design/icons";
import type { ColumnsType } from "antd/es/table";
import { approve, errorMessage, getOrder, getOrders, getProof, getReviewInfo, ship } from "./api";
import type { Order, Page, ReviewInfo, Status } from "./types";
import { statusColors, statusLabels, formatMoney, formatDate } from "./types";
import { PageHeader } from "./PageHeader";

type Props = { title: string; fixedStatus?: Status };
export function Orders({ title, fixedStatus }: Props) {
  const { message } = AntApp.useApp();
  const [status, setStatus] = useState<Status | undefined>(fixedStatus);
  const [page, setPage] = useState(1), [limit, setLimit] = useState(20), [version, setVersion] = useState(0);
  const [data, setData] = useState<Page<Order>>({ items: [], total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true), [error, setError] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const isShippingPage = fixedStatus === "PENDING";

  const [dispatchId, setDispatchId] = useState<string | null>(null);

  const [keyword, setKeyword] = useState("");

  const [dispatchStatus, setDispatchStatus] = useState<
    "WAITING" | "SUBMITTED" | undefined
  >(undefined);
  useEffect(() => { let alive = true; setLoading(true); setError(""); getOrders(page, limit, status, keyword, isShippingPage ? dispatchStatus : undefined).then(d => { if (alive) setData(d); }).catch(e => { if (alive) { setData({ items: [], total: 0, page, limit }); setError(errorMessage(e)); } }).finally(() => { if (alive) setLoading(false); }); return () => { alive = false; }; }, [page, limit, status, version, keyword, dispatchStatus, isShippingPage]);
  const columns: ColumnsType<Order> = [
    { title: "订单编号", dataIndex: "orderNo", width: 230, render: (v: string) => <Typography.Text copyable strong>{v}</Typography.Text> },
    {
      title: "商品 / 口味",
      width: 260,
      render: (_, order) => (
        <Space
          direction="vertical"
          size={6}
          style={{ width: "100%" }}
        >
          {(order.items ?? []).map(item => (
            <div key={item.id}>
              <Typography.Text strong>
                {item.productName}
              </Typography.Text>

              <div style={{ marginTop: 3 }}>
                <Tag color={item.flavor ? "blue" : "orange"}>
                  {item.flavor || "未记录口味"}
                </Tag>

                <Typography.Text type="secondary">
                  × {item.quantity}
                </Typography.Text>
              </div>
            </div>
          ))}
        </Space>
      ),
    },
    { title: "应付金额", dataIndex: "payableAmount", width: 110, render: (_, o) => <strong>{formatMoney(o.payableAmount, o.currency)}</strong> },
    {
      title: "状态",
      dataIndex: "status",
      width: 130,
      render: (s: Status, o: Order) => (
        s === "PENDING" && o.dispatchSubmittedAt
          ? <Tag color="orange">已提交出单</Tag>
          : <Tag color={statusColors[s]}>{statusLabels[s]}</Tag>
      ),
    },
    {
      title: "代发仓库",
      dataIndex: "dispatchWarehouse",
      width: 150,
      render: (v?: string | null, o?: Order) => (
        v ? (
          <div>
            <Typography.Text strong>{v}</Typography.Text>
            <div className="muted small">
              {formatDate(o?.dispatchSubmittedAt)}
            </div>
          </div>
        ) : <Typography.Text type="secondary">—</Typography.Text>
      ),
    },
    { title: "收货人", dataIndex: "receiverName", width: 150, render: (name: string | null, o) => <div>{name ?? "—"}<div className="muted small">{o.receiverPhone ?? ""}</div></div> },
    { title: "创建时间", dataIndex: "createdAt", width: 170, render: formatDate },
    {
      title: "操作",
      width: 115,
      fixed: "right",
      render: (_, o) => (
        o.status === "PENDING" ? (
          <Dropdown
            trigger={["click"]}
            menu={{
              items: [
                {
                  key: "ship",
                  label: "正式发货",
                  icon: <CarOutlined />,
                },
                {
                  key: "dispatch",
                  label: o.dispatchSubmittedAt
                    ? "已提交代发"
                    : "提交代发",
                  disabled: Boolean(o.dispatchSubmittedAt),
                },
                {
                  key: "detail",
                  label: "查看详情",
                  icon: <EyeOutlined />,
                },
              ],
              onClick: ({ key }) => {
                if (key === "dispatch") {
                  setDispatchId(o.id);
                } else {
                  setSelected(o.id);
                }
              },
            }}
          >
            <Button size="small">
              操作 <DownOutlined />
            </Button>
          </Dropdown>
        ) : (
          <Space wrap>
<Button
            size="small"
            type={o.status === "TOBEVERIFIED" ? "primary" : "default"}
            icon={<EyeOutlined />}
            onClick={() => setSelected(o.id)}
          >
            {o.status === "TOBEVERIFIED" ? "核验" : "详情"}
          </Button>
          <OrderLogisticsButton order={o} />
          </Space>
        )
      ),
    },
  ];
  return <><PageHeader title={title} subtitle={fixedStatus === "TOBEVERIFIED" ? "核对真实到账记录，再确认付款。" : fixedStatus === "PENDING" ? "查看收货信息并填写物流单号。" : "查看订单状态、收货信息和付款记录。"} extra={<Button icon={<ReloadOutlined />} loading={loading} onClick={() => setVersion(v => v + 1)}>刷新</Button>} />
    <Card className="data-card"><div className="table-toolbar"><Space wrap>

      <Input.Search
        allowClear
        placeholder="订单号 / 收货人 / 手机号 / 仓库"
        enterButton="搜索"
        style={{ width: 320, maxWidth: "100%" }}
        onSearch={value => {
          setKeyword(value.trim());
          setPage(1);
        }}
      />

      {isShippingPage && (
        <Select
          allowClear
          placeholder="全部发货状态"
          value={dispatchStatus}
          style={{ width: 160 }}
          options={[
            { label: "待发货", value: "WAITING" },
            { label: "已提交出单", value: "SUBMITTED" },
          ]}
          onChange={value => {
            setDispatchStatus(value);
            setPage(1);
          }}
        />
      )}
{!fixedStatus && <Select allowClear placeholder="全部状态" value={status} onChange={v => { setStatus(v); setPage(1); }} style={{ width: 160 }} options={Object.entries(statusLabels).map(([value, label]) => ({ value, label }))} />}<span className="muted">共 {data.total} 条订单</span></Space></div>{error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}<Table rowKey="id" columns={columns} dataSource={data.items} loading={loading} scroll={{ x: 1400 }} pagination={{ current: page, pageSize: limit, total: data.total, showSizeChanger: true, pageSizeOptions: [10, 20, 50], showTotal: t => `共 ${t} 条`, onChange: (p, l) => { setPage(l !== limit ? 1 : p); setLimit(l); } }} locale={{ emptyText: <Empty description="暂无订单" /> }} /></Card>
    {dispatchId && (
      <DispatchModal
        key={dispatchId}
        id={dispatchId}
        onClose={() => setDispatchId(null)}
        onChanged={() => {
          setDispatchId(null);
          setVersion(v => v + 1);
          message.success("已提交代发，等待仓库出单");
        }}
      />
    )}

    {selected && <OrderDetail key={selected} id={selected} onClose={() => setSelected(null)} onChanged={() => { setSelected(null); setVersion(v => v + 1); message.success("订单已更新"); }} />}</>;
}

function OrderDetail({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const { message } = AntApp.useApp();
  const [order, setOrder] = useState<Order | null>(null);
  const [review, setReview] = useState<ReviewInfo | null>(null);
  const [loading, setLoading] = useState(true), [error, setError] = useState(""), [reviewError, setReviewError] = useState("");
  const [proof, setProof] = useState<Blob | null>(null), [proofUrl, setProofUrl] = useState(""), [proofLoading, setProofLoading] = useState(false);
  const [confirm, setConfirm] = useState(false), [checked, setChecked] = useState(false), [shipping, setShipping] = useState(false), [busy, setBusy] = useState(false);
  const [form] = Form.useForm<{ shippingCompany: string; trackingNo: string }>();
  useEffect(() => { let alive = true; getOrder(id).then(d => { if (alive) setOrder(d); }).catch(e => { if (alive) setError(errorMessage(e)); }).finally(() => { if (alive) setLoading(false); }); getReviewInfo(id).then(d => { if (alive) setReview(d); }).catch(e => { if (alive) setReviewError(errorMessage(e)); }); return () => { alive = false; }; }, [id]);
  useEffect(() => { if (!proof) { setProofUrl(""); return; } const url = URL.createObjectURL(proof); setProofUrl(url); return () => URL.revokeObjectURL(url); }, [proof]);
  const loadProof = async () => { setProofLoading(true); try { const blob = await getProof(id); if (!["image/png", "image/jpeg", "image/webp"].includes(blob.type.split(";")[0])) throw new Error("服务器未返回有效图片"); setProof(blob); } catch (e) { message.error(errorMessage(e)); } finally { setProofLoading(false); } };
  async function approveOrder() { if (!checked || busy || !proof) return; setBusy(true); try { await approve(id); onChanged(); } catch (e) { message.error(errorMessage(e)); } finally { setBusy(false); } }
  async function shipOrder(values: { shippingCompany: string; trackingNo: string }) { if (busy) return; setBusy(true); try { await ship(id, values.shippingCompany.trim(), values.trackingNo.trim()); onChanged(); } catch (e) { message.error(errorMessage(e)); } finally { setBusy(false); } }
  return <Drawer title="订单详情" width="min(720px, 100vw)" open onClose={() => { if (!busy) onClose(); }} closable={!busy} maskClosable={!busy} extra={order && <Tag color={order.status === "PENDING" && order.dispatchSubmittedAt ? "orange" : statusColors[order.status]}>
      {order.status === "PENDING" && order.dispatchSubmittedAt
        ? "已提交出单"
        : statusLabels[order.status]}
    </Tag>}>
    {loading ? <Spin /> : error ? <Alert type="error" message={error} /> : order && <Space direction="vertical" size="large" style={{ width: "100%" }}>
      <div className="order-amount"><span>应付金额</span><strong>{formatMoney(order.payableAmount, order.currency)}</strong><Typography.Text copyable>{order.orderNo}</Typography.Text></div>
      {order && <CopyAddressButton order={order} />}
            {order && <OrderLogisticsButton order={order} />}

      <Descriptions title="订单信息" bordered size="small" column={1}><Descriptions.Item label="创建时间">{formatDate(order.createdAt)}</Descriptions.Item><Descriptions.Item label="收货人">{order.receiverName ?? "—"}</Descriptions.Item><Descriptions.Item label="联系电话">{order.receiverPhone ?? "—"}</Descriptions.Item><Descriptions.Item label="收货地址">{order.receiverAddress ?? "—"}</Descriptions.Item><Descriptions.Item label="备注">{order.remark ?? "—"}</Descriptions.Item><Descriptions.Item label="物流">{order.shippingCompany ? `${order.shippingCompany} · ${order.trackingNo ?? ""}` : "—"}</Descriptions.Item></Descriptions>
      {order.dispatchSubmittedAt && (
        <Card title="代发出单信息" size="small">
          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label="代发仓库">
              {order.dispatchWarehouse || "—"}
            </Descriptions.Item>
            <Descriptions.Item label="提交时间">
              {formatDate(order.dispatchSubmittedAt)}
            </Descriptions.Item>
            <Descriptions.Item label="出单进度">
              <Tag color={order.status === "PENDING" ? "orange" : "green"}>
                {order.status === "PENDING" ? "等待仓库出单" : "已正式发货"}
              </Tag>
            </Descriptions.Item>
          </Descriptions>
        </Card>
      )}

      <Card title="订单商品 / 配货清单" size="small">
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={order.items ?? []}
          scroll={{ x: 560 }}
          columns={[
            {
              title: "商品名称",
              dataIndex: "productName",
              render: (value: string) => (
                <Typography.Text strong>
                  {value}
                </Typography.Text>
              ),
            },
            {
              title: "客户选择口味",
              dataIndex: "flavor",
              width: 160,
              render: (value?: string | null) =>
                value ? (
                  <Tag
                    color="blue"
                    style={{
                      fontSize: 13,
                      whiteSpace: "normal",
                      padding: "4px 8px",
                    }}
                  >
                    {value}
                  </Tag>
                ) : (
                  <Tag color="orange">
                    未记录口味
                  </Tag>
                ),
            },
            {
              title: "数量",
              dataIndex: "quantity",
              width: 80,
              render: (value: number) => (
                <Typography.Text strong>
                  × {value}
                </Typography.Text>
              ),
            },
            {
              title: "小计",
              dataIndex: "subtotal",
              width: 110,
              render: (value) =>
                formatMoney(value, order.currency),
            },
          ]}
        />

        <div
          style={{
            marginTop: 16,
            padding: 12,
            background: "#f5f7fa",
            borderRadius: 8,
            textAlign: "right",
          }}
        >
          <Typography.Text strong>
            商品合计：
            {(order.items ?? []).reduce(
              (total, item) => total + item.quantity,
              0,
            )} 件
          </Typography.Text>
        </div>
      </Card>
      <Card title="付款凭证" size="small">{reviewError && <Alert type="error" message={reviewError} showIcon />}{review ? <><Descriptions size="small" column={1}>

        <Descriptions.Item label="交易流水号">{review.transactionNo ? <Typography.Text copyable>{review.transactionNo}</Typography.Text> : "—"}</Descriptions.Item>

        <Descriptions.Item label="提交时间">{formatDate(review.paymentSubmittedAt)}</Descriptions.Item></Descriptions>{proofUrl ? <div className="proof-image"><Image src={proofUrl} alt="付款凭证" style={{ maxHeight: 420, objectFit: "contain" }} /></div> : review.hasProof ? <Button icon={<EyeOutlined />} loading={proofLoading} onClick={loadProof}>查看私有付款凭证</Button> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="无付款凭证" />}</> : !reviewError && <Spin />}</Card>
      {order.status === "TOBEVERIFIED" && (
        <>
          <Alert
            type="warning"
            showIcon
            message="请在实际收款账户中核对到账金额、付款时间及收款记录，确认该笔付款未被其他订单使用。截图本身不能证明到账。"
          />

          <Button
            type="primary"
            block
            size="large"
            icon={<CheckCircleOutlined />}
            disabled={!proof || busy}
            onClick={() => {
              setChecked(false);
              setConfirm(true);
            }}
          >
            核验通过
          </Button>
        </>
      )}
      {order.status === "PENDING" && <Button type="primary" block size="large" icon={<CarOutlined />} onClick={() => { form.resetFields(); setShipping(true); }}>填写物流并发货</Button>}
    </Space>}
    <Modal
      title="确认付款"
      open={confirm}
      onCancel={() => {
        if (!busy) {
          setConfirm(false);
        }
      }}
      onOk={approveOrder}
      okText="确认已到账"
      cancelText="取消"
      okButtonProps={{
        disabled: !checked || !proof,
      }}
      confirmLoading={busy}
      closable={!busy}
      maskClosable={!busy}
    >
      <Alert
        type="warning"
        showIcon
        message="请确认实际到账"
        description="付款截图仅作为核验参考，请以实际收款账户中的到账记录为准。"
        style={{ marginBottom: 16 }}
      />

      <p>
        确认后，订单将进入待发货状态。
        此操作不会自动收款。
      </p>

      <Checkbox
        checked={checked}
        onChange={(e) => setChecked(e.target.checked)}
      >
        我已核对实际到账金额、付款时间及收款记录，
        并确认该笔付款未被其他订单重复使用。
      </Checkbox>
    </Modal>
    <Modal title="订单发货" open={shipping} onCancel={() => { if (!busy) setShipping(false); }} onOk={() => form.submit()} okText="确认发货" confirmLoading={busy} closable={!busy} maskClosable={!busy}><Alert
        type="info"
        showIcon
        message="请核对商品口味及数量后发货"
        style={{ marginBottom: 16 }}
      />

      <Table
        size="small"
        rowKey="id"
        pagination={false}
        dataSource={order?.items ?? []}
        style={{ marginBottom: 20 }}
        columns={[
          {
            title: "商品",
            dataIndex: "productName",
          },
          {
            title: "口味",
            dataIndex: "flavor",
            render: (value?: string | null) => (
              <Tag color={value ? "blue" : "orange"}>
                {value || "未记录口味"}
              </Tag>
            ),
          },
          {
            title: "数量",
            dataIndex: "quantity",
            width: 70,
            render: (value: number) => (
              <Typography.Text strong>
                × {value}
              </Typography.Text>
            ),
          },
        ]}
      />

      {(order?.items ?? []).some(item => !item.flavor) && (
        <Alert
          type="warning"
          showIcon
          message="部分商品未记录口味"
          description="如该商品需要选择口味，请联系客户确认后再发货。"
          style={{ marginBottom: 16 }}
        />
      )}

      
        <div style={{ marginBottom: 16 }}>
          {order && <CopyAddressButton order={order} />}
        </div>
        <Form form={form} layout="vertical" onFinish={shipOrder}><Form.Item name="shippingCompany" label="快递公司" rules={[{ required: true, whitespace: true, max: 100 }]}><Input placeholder="请输入物流公司" /></Form.Item><Form.Item name="trackingNo" label="快递单号" rules={[{ required: true, whitespace: true, max: 100 }]}><Input placeholder="请输入真实物流单号" /></Form.Item></Form></Modal>
  </Drawer>;
}
