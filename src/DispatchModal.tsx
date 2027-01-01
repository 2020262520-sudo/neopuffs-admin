import { CopyAddressButton } from "./CopyAddressButton";
import { useState } from "react";

import {
    Alert,
    App,
    Button,
    Descriptions,
    Form,
    Input,
    Modal,
    Space,
    Spin,
    Table,
    Tag,
    Typography,
} from "antd";

import { CopyOutlined } from "@ant-design/icons";

import { useEffect } from "react";

import {
    getOrder,
    submitDispatch,
    errorMessage,
} from "./api";

import type { Order } from "./types";

interface Props {
    id: string;
    onClose: () => void;
    onChanged: () => void;
}

export function DispatchModal({
    id,
    onClose,
    onChanged,
}: Props) {
    const { message } = App.useApp();

    const [order, setOrder] =
        useState<Order | null>(null);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const [form] = Form.useForm<{
        warehouse: string;
    }>();

    useEffect(() => {
        let active = true;

        getOrder(id)
            .then(result => {
                if (active) setOrder(result);
            })
            .catch(e => {
                if (active) setError(errorMessage(e));
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [id]);

    const canSubmit =
        order?.status === "PENDING" &&
        !order.dispatchSubmittedAt;

    const copyInfo = async () => {
        if (!order) return;

        const items = order.items.map(item =>
            `${item.productName} / ${item.flavor || "未记录口味"} × ${item.quantity}`
        );

        const content = [
            `订单编号：${order.orderNo}`,
            "",
            ...items,
            "",
            `收货人：${order.receiverName || ""}`,
            `手机号：${order.receiverPhone || ""}`,
            `地址：${order.receiverAddress || ""}`,
            `备注：${order.remark || "无"}`,
        ].join("\n");

        try {
            await navigator.clipboard.writeText(content);
            message.success("配货信息已复制");
        } catch {
            message.error("复制失败，请手动复制");
        }
    };

    const submit = async (
        values: { warehouse: string },
    ) => {
        if (busy || !canSubmit) return;

        setBusy(true);

        try {
            await submitDispatch(
                id,
                values.warehouse.trim(),
            );

            onChanged();
        } catch (e) {
            message.error(errorMessage(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Modal
            title="提交代发仓库"
            open
            width={720}
            okText="确认提交代发"
            cancelText="取消"
            onOk={() => form.submit()}
            onCancel={() => {
                if (!busy) onClose();
            }}
            confirmLoading={busy}
            closable={!busy}
            maskClosable={!busy}
            okButtonProps={{
                disabled: loading || !canSubmit,
            }}
        >
            {loading ? (
                <Spin />
            ) : error ? (
                <Alert type="error" message={error} />
            ) : order && (
                <Space
                    direction="vertical"
                    size="middle"
                    style={{ width: "100%" }}
                >
                    <Alert
                        type="info"
                        showIcon
                        message="提交后进入已提交出单状态"
                        description="等待代发仓库返回物流单号，此操作不会将订单标记为已发货。"
                    />

                    {!canSubmit && (
                        <Alert
                            type="warning"
                            showIcon
                            message="该订单已提交代发或不允许提交"
                        />
                    )}

                    <CopyAddressButton order={order} />

                    <Descriptions
                        bordered
                        size="small"
                        column={1}
                        title="收货信息"
                    >
                        <Descriptions.Item label="订单编号">
                            <Typography.Text copyable>
                                {order.orderNo}
                            </Typography.Text>
                        </Descriptions.Item>

                        <Descriptions.Item label="收货人">
                            {order.receiverName}
                        </Descriptions.Item>

                        <Descriptions.Item label="联系电话">
                            <Typography.Text copyable>
                                {order.receiverPhone || ""}
                            </Typography.Text>
                        </Descriptions.Item>

                        <Descriptions.Item label="收货地址">
                            <Typography.Text copyable>
                                {order.receiverAddress || ""}
                            </Typography.Text>
                        </Descriptions.Item>

                        <Descriptions.Item label="备注">
                            {order.remark || "无"}
                        </Descriptions.Item>
                    </Descriptions>

                    <Table
                        rowKey="id"
                        size="small"
                        pagination={false}
                        dataSource={order.items}
                        columns={[
                            {
                                title: "商品",
                                dataIndex: "productName",
                            },
                            {
                                title: "口味",
                                dataIndex: "flavor",
                                render: (v?: string | null) => (
                                    <Tag color={v ? "blue" : "orange"}>
                                        {v || "未记录口味"}
                                    </Tag>
                                ),
                            },
                            {
                                title: "数量",
                                dataIndex: "quantity",
                                width: 70,
                            },
                        ]}
                    />

                    <Button
                        block
                        icon={<CopyOutlined />}
                        onClick={copyInfo}
                    >
                        一键复制代发配货信息
                    </Button>

                    <Form
                        form={form}
                        layout="vertical"
                        onFinish={submit}
                        disabled={busy || !canSubmit}
                    >
                        <Form.Item
                            name="warehouse"
                            label="代发仓库"
                            rules={[
                                {
                                    required: true,
                                    whitespace: true,
                                    message: "请输入代发仓库名称",
                                },
                                {
                                    max: 100,
                                    message: "仓库名称不能超过100个字符",
                                },
                            ]}
                        >
                            <Input
                                placeholder="例如：广州仓库、深圳仓库"
                                maxLength={100}
                                showCount
                            />
                        </Form.Item>
                    </Form>
                </Space>
            )}
        </Modal>
    );
}
