import { useState } from "react";
import {
    Alert,
    Button,
    Descriptions,
    Modal,
    Spin,
    Space,
    Typography,
} from "antd";

import {
    CarOutlined,
    ReloadOutlined,
} from "@ant-design/icons";

import {
    getAdminLogistics,
    errorMessage,
    type AdminLogistics,
} from "./api";

import type { Order } from "./types";

export function OrderLogisticsButton({
    order,
}: {
    order: Order;
}) {
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<AdminLogistics | null>(null);
    const [error, setError] = useState("");

    async function load() {
        if (loading) return;

        setLoading(true);
        setError("");

        try {
            setResult(await getAdminLogistics(order.id));
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    if (
        !["SHIPPING", "COMPLETED"].includes(order.status) ||
        !order.trackingNo
    ) return null;

    return (
        <>
            <Button
                size="small"
                icon={<CarOutlined />}
                onClick={event => {
                    event.stopPropagation();
                    setOpen(true);
                    void load();
                }}
            >
                查看物流
            </Button>

            <Modal
                open={open}
                title="快递物流详情"
                onCancel={() => setOpen(false)}
                footer={[
                    <Button
                        key="refresh"
                        icon={<ReloadOutlined />}
                        loading={loading}
                        onClick={load}
                    >
                        刷新物流
                    </Button>,
                    <Button
                        key="close"
                        type="primary"
                        onClick={() => setOpen(false)}
                    >
                        关闭
                    </Button>,
                ]}
            >
                <Space
                    direction="vertical"
                    size={16}
                    style={{ width: "100%" }}
                >
                    <Descriptions column={1} bordered size="small">
                        <Descriptions.Item label="快递公司">
                            {order.shippingCompany || "未知"}
                        </Descriptions.Item>

                        <Descriptions.Item label="快递单号">
                            <Typography.Text copyable>
                                {order.trackingNo}
                            </Typography.Text>
                        </Descriptions.Item>
                    </Descriptions>

                    {loading && <Spin />}

                    {error && (
                        <Alert type="error" showIcon message={error} />
                    )}

                    {result?.latest && (
                        <Alert
                            type="success"
                            showIcon
                            message="最新物流动态"
                            description={
                                <>
                                    <p>{result.latest.description}</p>
                                    <small>{result.latest.time}</small>
                                </>
                            }
                        />
                    )}

                    {result?.status === "empty" && (
                        <Alert
                            type="info"
                            showIcon
                            message="暂未查询到物流轨迹"
                        />
                    )}

                    {result?.status === "unavailable" && (
                        <Alert
                            type="warning"
                            showIcon
                            message="物流服务暂时不可用"
                        />
                    )}

                    {result?.stale && (
                        <Alert
                            type="warning"
                            message="当前显示上一次成功查询的物流信息"
                        />
                    )}

                    {result && (
                        <Typography.Text type="secondary">
                            查询时间：
                            {new Date(result.queriedAt).toLocaleString("zh-CN")}
                        </Typography.Text>
                    )}

                    <Typography.Text type="secondary">
                        物流查询使用后端缓存，刷新不会强制消耗接口额度。
                    </Typography.Text>
                </Space>
            </Modal>
        </>
    );
}
