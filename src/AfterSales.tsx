import { AfterSaleEvidence } from "./AfterSaleEvidence";
import { useEffect, useState } from "react";

import {
    App,
    Alert,
    Button,
    Card,
    Descriptions,
    Drawer,
    Input,
    Space,
    Table,
    Tag,
    Typography,
} from "antd";

import {
    getAfterSales,
    handleAfterSale,
    errorMessage,
    type AdminAfterSale,
} from "./api";

const names = {
    PENDING: "待处理",
    PROCESSING: "处理中",
    RESOLVED: "已解决",
    REJECTED: "已拒绝",
};

const colors = {
    PENDING: "orange",
    PROCESSING: "blue",
    RESOLVED: "green",
    REJECTED: "red",
};

export function AfterSales() {
    const { message, modal } = App.useApp();

    const [items, setItems] = useState<AdminAfterSale[]>([]);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [reply, setReply] = useState("");
    const [selected, setSelected] = useState<AdminAfterSale | null>(null);

    async function load() {
        setLoading(true);
        setError("");

        try {
            const data = await getAfterSales(page);
            setItems(data.items);
            setTotal(data.total);
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void load();
    }, [page]);

    function handle(status: "PROCESSING" | "RESOLVED" | "REJECTED") {
        if (!selected || busy) return;

        if (status !== "PROCESSING" && !reply.trim()) {
            message.warning("请填写处理结果");
            return;
        }

        const id = selected.id;

        modal.confirm({
            title: `确认${names[status]}？`,
            content: "处理结果将同步展示给客户。",
            okText: "确认",
            cancelText: "取消",

            async onOk() {
                setBusy(true);

                try {
                    await handleAfterSale(id, status, reply.trim());

                    message.success("售后状态已更新");
                    setSelected(null);
                    setReply("");

                    await load();
                } catch (e) {
                    message.error(errorMessage(e));
                } finally {
                    setBusy(false);
                }
            },
        });
    }

    const active =
        selected?.status === "PENDING" ||
        selected?.status === "PROCESSING";

    return (
        <Space direction="vertical" size={16} style={{ width: "100%" }}>
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
            }}>
                <div>
                    <h1>售后管理</h1>
                    <Typography.Text type="secondary">
                        处理客户订单售后申请
                    </Typography.Text>
                </div>

                <Button loading={loading} onClick={load}>
                    刷新
                </Button>
            </div>

            {error && <Alert type="error" message={error} />}

            <Card>
                <Table<AdminAfterSale>
                    rowKey="id"
                    loading={loading}
                    dataSource={items}
                    scroll={{ x: 850 }}
                    pagination={{
                        current: page,
                        total,
                        pageSize: 30,
                        showSizeChanger: false,
                        onChange: setPage,
                    }}
                    columns={[
                        {
                            title: "订单编号",
                            render: (_, row) => row.order.orderNo,
                        },
                        {
                            title: "客户",
                            render: (_, row) =>
                                row.order.receiverName || "—",
                        },
                        {
                            title: "售后原因",
                            dataIndex: "reason",
                        },
                        {
                            title: "售后状态",
                            render: (_, row) => (
                                <Tag color={colors[row.status]}>
                                    {names[row.status]}
                                </Tag>
                            ),
                        },
                        {
                            title: "申请时间",
                            render: (_, row) =>
                                new Date(row.createdAt).toLocaleString("zh-CN"),
                        },
                        {
                            title: "操作",
                            render: (_, row) => (
                                <Button onClick={() => {
                                    setSelected(row);
                                    setReply(row.reply || "");
                                }}>
                                    查看详情
                                </Button>
                            ),
                        },
                    ]}
                />
            </Card>

            <Drawer
                title="售后申请详情"
                width="min(680px, 100vw)"
                open={Boolean(selected)}
                onClose={() => {
                    if (!busy) setSelected(null);
                }}
            >
                {selected && (
                    <Space
                        direction="vertical"
                        size={16}
                        style={{ width: "100%" }}
                    >
                        <Descriptions bordered column={1} size="small">
                            <Descriptions.Item label="订单编号">
                                {selected.order.orderNo}
                            </Descriptions.Item>

                            <Descriptions.Item label="客户姓名">
                                {selected.order.receiverName}
                            </Descriptions.Item>

                            <Descriptions.Item label="联系电话">
                                {selected.order.receiverPhone}
                            </Descriptions.Item>

                            <Descriptions.Item label="售后原因">
                                {selected.reason}
                            </Descriptions.Item>

                            <Descriptions.Item label="售后状态">
                                <Tag color={colors[selected.status]}>
                                    {names[selected.status]}
                                </Tag>
                            </Descriptions.Item>

                            <Descriptions.Item label="问题描述">
                                <div style={{
                                    whiteSpace: "pre-wrap",
                                    overflowWrap: "anywhere",
                                }}>
                                    {selected.description}
                                </div>
                            </Descriptions.Item>
                        </Descriptions>

                        <AfterSaleEvidence
                            items={selected.evidence || []}
                        />

                        <Card title="订单商品" size="small">
                            {selected.order.items.map(item => (
                                <p key={item.id}>
                                    {item.productName}
                                    {" · "}
                                    {item.flavor || "未记录口味"}
                                    {" × "}
                                    {item.quantity}
                                </p>
                            ))}
                        </Card>

                        {active && (
                            <Alert
                                type="warning"
                                showIcon
                                message="售后处理中，订单相关发货和确认收货操作已暂停。"
                            />
                        )}

                        <Typography.Text strong>
                            处理结果 / 客户回复
                        </Typography.Text>

                        <Input.TextArea
                            rows={5}
                            value={reply}
                            disabled={!active || busy}
                            onChange={e => setReply(e.target.value)}
                            maxLength={500}
                            showCount
                        />

                        {active && (
                            <Space wrap>
                                {selected.status === "PENDING" && (
                                    <Button
                                        type="primary"
                                        disabled={busy}
                                        onClick={() => handle("PROCESSING")}
                                    >
                                        受理售后
                                    </Button>
                                )}

                                <Button
                                    type="primary"
                                    disabled={busy}
                                    onClick={() => handle("RESOLVED")}
                                >
                                    标记已解决
                                </Button>

                                <Button
                                    danger
                                    disabled={busy}
                                    onClick={() => handle("REJECTED")}
                                >
                                    拒绝申请
                                </Button>
                            </Space>
                        )}
                    </Space>
                )}
            </Drawer>
        </Space>
    );
}
