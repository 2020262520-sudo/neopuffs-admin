import {
    useEffect,
    useRef,
    useState,
} from "react";

import {
    App,
    Alert,
    Button,
    Card,
    Col,
    Descriptions,
    Input,
    Modal,
    Row,
    Space,
    Table,
    Tag,
    Typography,
} from "antd";

import {
    StopOutlined,
    PlayCircleOutlined,
    ReloadOutlined,
    SafetyCertificateOutlined,
    HistoryOutlined,
} from "@ant-design/icons";

import {
    getPaymentConfig,
    getPaymentLogs,
    stopPayment,
    resumePayment,
    stopPaymentChannel,
    errorMessage,
} from "./api";

import {
    PaymentChannelCard,
    paymentNames,
} from "./PaymentChannelCard";

import { formatDate } from "./types";

import type {
    PaymentConfig,
    PaymentMethod,
    PaymentOperationLog,
} from "./types";

const { Title, Text } = Typography;

type StopTarget = "GLOBAL" | PaymentMethod;

const actionLabels: Record<string, string> = {
    UPDATE_QRCODE: "更换二维码",
    STOP_PAYMENT: "停止收款",
    RESUME_PAYMENT: "恢复收款",
};

const actionColors: Record<string, string> = {
    UPDATE_QRCODE: "blue",
    STOP_PAYMENT: "red",
    RESUME_PAYMENT: "green",
};

export function PaymentSettings() {
    const { message, modal } = App.useApp();

    const [config, setConfig] =
        useState<PaymentConfig | null>(null);

    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [loadError, setLoadError] = useState("");

    const lock = useRef(false);

    const [stopTarget, setStopTarget] =
        useState<StopTarget | null>(null);

    const [reason, setReason] = useState(
        "收款系统临时维护，请稍后再试",
    );

    const [logs, setLogs] =
        useState<PaymentOperationLog[]>([]);

    const [logsLoading, setLogsLoading] =
        useState(false);

    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);

    const pageSize = 20;

    const channels = config?.channels ?? [];

    const globalEnabled =
        config?.globalEnabled === true;

    const readyChannels = channels.filter(
        (channel) =>
            channel.enabled &&
            channel.hasQrcode,
    );

    const activeCount = globalEnabled
        ? readyChannels.length
        : 0;

    async function loadConfig() {
        setLoading(true);
        setLoadError("");

        try {
            const result = await getPaymentConfig();

            if (
                typeof result.globalEnabled !== "boolean" ||
                !Array.isArray(result.channels)
            ) {
                throw new Error(
                    "后端尚未升级至双支付渠道接口",
                );
            }

            setConfig(result);

        } catch (error) {
            setConfig(null);
            setLoadError(errorMessage(error));

        } finally {
            setLoading(false);
        }
    }

    async function loadLogs(currentPage = 1) {
        setLogsLoading(true);

        try {
            const result = await getPaymentLogs(
                currentPage,
                pageSize,
            );

            setLogs(result.items);
            setTotal(result.total);
            setPage(currentPage);

        } catch (error) {
            message.error(errorMessage(error));

        } finally {
            setLogsLoading(false);
        }
    }

    useEffect(() => {
        void loadConfig();
        void loadLogs();
    }, []);

    async function execute(
        action: () => Promise<unknown>,
        successText: string,
    ): Promise<boolean> {
        if (lock.current) return false;

        lock.current = true;
        setBusy(true);

        try {
            await action();

            message.success(successText);

            await Promise.all([
                loadConfig(),
                loadLogs(1),
            ]);

            return true;

        } catch (error) {
            message.error(errorMessage(error));

            await loadConfig();

            return false;

        } finally {
            lock.current = false;
            setBusy(false);
        }
    }

    function openStop(target: StopTarget) {
        setReason(
            target === "GLOBAL"
                ? "收款系统临时维护，请稍后再试"
                : `${paymentNames[target]}暂时维护，请选择其他支付方式`,
        );

        setStopTarget(target);
    }

    async function handleStop() {
        if (!stopTarget) return;

        const text = reason.trim();

        if (!text || text.length > 200) {
            message.warning("请输入有效的暂停原因");
            return;
        }

        const target = stopTarget;

        const success = await execute(
            () =>
                target === "GLOBAL"
                    ? stopPayment(text)
                    : stopPaymentChannel(target, text),

            target === "GLOBAL"
                ? "已紧急停止全部商城收款"
                : `${paymentNames[target]}已停用`,
        );

        if (success) {
            setStopTarget(null);
        }
    }

    function handleResume() {
        if (!config || !readyChannels.length) {
            message.warning(
                "请至少启用一个已配置二维码的支付渠道",
            );
            return;
        }

        const version = config.version;

        const names = readyChannels
            .map((channel) =>
                paymentNames[channel.paymentMethod],
            )
            .join("、");

        modal.confirm({
            title: "确认解除全局支付暂停？",

            content:
                `恢复后以下渠道将开放收款：${names}。请确认收款账户正确。`,

            okText: "确认恢复",
            cancelText: "取消",

            onOk: async () => {
                const success = await execute(
                    () => resumePayment(version),
                    "商城收款服务已恢复",
                );

                if (!success) {
                    throw new Error("恢复收款失败");
                }
            },
        });
    }

    return (
        <div>
            <Row
                justify="space-between"
                align="middle"
                gutter={[16, 16]}
                style={{ marginBottom: 24 }}
            >
                <Col>
                    <Title level={3} style={{ margin: 0 }}>
                        支付管理
                    </Title>

                    <Text type="secondary">
                        微信支付 / 支付宝 / 全局收款安全控制
                    </Text>
                </Col>

                <Col>
                    <Button
                        icon={<ReloadOutlined />}
                        loading={loading}
                        disabled={busy}
                        onClick={() => {
                            void loadConfig();
                            void loadLogs(1);
                        }}
                    >
                        刷新配置
                    </Button>
                </Col>
            </Row>

            {loadError && (
                <Alert
                    type="error"
                    showIcon
                    message="支付配置加载失败"
                    description={loadError}
                    style={{ marginBottom: 16 }}
                />
            )}

            <Card
                loading={loading}
                style={{ marginBottom: 20 }}
                title={
                    <Space>
                        <SafetyCertificateOutlined />
                        商城支付控制中心
                    </Space>
                }
                extra={
                    <Tag color={
                        !config
                            ? "default"
                            : globalEnabled
                                ? "success"
                                : "error"
                    }>
                        {!config
                            ? "状态未知"
                            : globalEnabled
                                ? "全局已开启"
                                : "全局已暂停"}
                    </Tag>
                }
            >
                <Row gutter={[24, 24]}>
                    <Col xs={24} lg={15}>
                        <Title
                            level={2}
                            style={{
                                marginTop: 0,
                                color: !config
                                    ? "#888"
                                    : activeCount > 0
                                        ? "#16a34a"
                                        : "#dc2626",
                            }}
                        >
                            {!config
                                ? "支付状态未知"
                                : !globalEnabled
                                    ? "全部收款已暂停"
                                    : activeCount > 0
                                        ? "支付服务运行中"
                                        : "暂无可用支付渠道"}
                        </Title>

                        <Text type="secondary">
                            全局紧急停止不会改变微信、
                            支付宝各自的启用配置。
                        </Text>

                        <Descriptions
                            column={1}
                            size="small"
                            style={{ marginTop: 20 }}
                        >
                            <Descriptions.Item label="可用渠道">
                                {activeCount} / 2
                            </Descriptions.Item>

                            <Descriptions.Item label="全局配置版本">
                                {config?.version ?? "—"}
                            </Descriptions.Item>

                            <Descriptions.Item label="最后更新时间">
                                {formatDate(config?.updatedAt)}
                            </Descriptions.Item>

                            <Descriptions.Item label="全局暂停原因">
                                {config?.suspendReason || "—"}
                            </Descriptions.Item>
                        </Descriptions>
                    </Col>

                    <Col xs={24} lg={9}>
                        <Space
                            direction="vertical"
                            size={12}
                            style={{ width: "100%" }}
                        >
                            <Button
                                danger
                                type="primary"
                                size="large"
                                block
                                icon={<StopOutlined />}
                                disabled={busy}
                                onClick={() => openStop("GLOBAL")}
                                style={{ height: 54 }}
                            >
                                紧急停止全部收款
                            </Button>

                            <Button
                                size="large"
                                block
                                icon={<PlayCircleOutlined />}
                                disabled={
                                    busy ||
                                    loading ||
                                    !config ||
                                    globalEnabled ||
                                    !readyChannels.length
                                }
                                onClick={handleResume}
                            >
                                恢复商城收款
                            </Button>

                            <Text type="secondary">
                                停止收款不影响已付款订单
                                提交凭证、核验及发货。
                            </Text>
                        </Space>
                    </Col>
                </Row>

                {!globalEnabled && config && (
                    <Alert
                        type="warning"
                        showIcon
                        style={{ marginTop: 16 }}
                        message="当前全局支付处于暂停状态"
                        description="可以配置并启用独立渠道，确认无误后再恢复全局收款。"
                    />
                )}
            </Card>

            <Row
                gutter={[20, 20]}
                style={{ marginBottom: 20 }}
            >
                {(["WECHAT", "ALIPAY"] as const).map(
                    (method) => (
                        <Col
                            key={method}
                            xs={24}
                            xl={12}
                        >
                            <PaymentChannelCard
                                method={method}
                                channel={channels.find(
                                    (channel) =>
                                        channel.paymentMethod === method,
                                )}
                                globalEnabled={globalEnabled}
                                busy={busy || loading}
                                execute={execute}
                                onStop={openStop}
                            />
                        </Col>
                    ),
                )}
            </Row>

            <Card
                title={
                    <Space>
                        <HistoryOutlined />
                        支付操作日志
                    </Space>
                }
            >
                <Table<PaymentOperationLog>
                    rowKey="id"
                    loading={logsLoading}
                    dataSource={logs}
                    scroll={{ x: 900 }}
                    pagination={{
                        current: page,
                        pageSize,
                        total,
                        showSizeChanger: false,
                        onChange: (value) =>
                            void loadLogs(value),
                    }}
                    columns={[
                        {
                            title: "操作渠道",
                            width: 120,

                            render: (_, record) => {
                                const method =
                                    record.afterData?.method ??
                                    record.beforeData?.method;

                                if (method === "WECHAT") {
                                    return (
                                        <Tag color="green">
                                            微信支付
                                        </Tag>
                                    );
                                }

                                if (method === "ALIPAY") {
                                    return (
                                        <Tag color="blue">
                                            支付宝
                                        </Tag>
                                    );
                                }

                                return (
                                    <Tag>
                                        全局 / 旧记录
                                    </Tag>
                                );
                            },
                        },
                        {
                            title: "操作类型",
                            dataIndex: "action",
                            width: 130,
                            render: (value: string) => (
                                <Tag color={actionColors[value]}>
                                    {actionLabels[value] || value}
                                </Tag>
                            ),
                        },
                        {
                            title: "操作管理员",
                            dataIndex: "operatorName",
                            width: 140,
                            render: (value, record) =>
                                value || record.operatorId,
                        },
                        {
                            title: "操作原因",
                            dataIndex: "reason",
                            render: (value) => value || "—",
                        },
                        {
                            title: "配置版本",
                            width: 100,
                            render: (_, record) =>
                                String(
                                    record.afterData?.version ?? "—",
                                ),
                        },
                        {
                            title: "操作时间",
                            dataIndex: "createdAt",
                            width: 190,
                            render: (value) =>
                                formatDate(value),
                        },
                    ]}
                />
            </Card>

            <Modal
                title={
                    stopTarget === "GLOBAL"
                        ? "紧急停止全部商城收款"
                        : stopTarget
                            ? `停用${paymentNames[stopTarget]}`
                            : "停止收款"
                }
                open={stopTarget !== null}
                onCancel={() => {
                    if (!busy) setStopTarget(null);
                }}
                onOk={handleStop}
                okText="确认停止"
                cancelText="取消"
                confirmLoading={busy}
                closable={!busy}
                maskClosable={false}
                okButtonProps={{
                    danger: true,
                    disabled: !reason.trim(),
                }}
                cancelButtonProps={{
                    disabled: busy,
                }}
            >
                <Alert
                    type="error"
                    showIcon
                    message={
                        stopTarget === "GLOBAL"
                            ? "全部支付渠道将停止提供收款二维码"
                            : "当前支付渠道将停止提供收款二维码"
                    }
                    description="已经付款的客户仍可提交付款凭证。已被保存的静态二维码不会自动失效。"
                    style={{ marginBottom: 20 }}
                />

                <Text strong>暂停原因 / 商城公告</Text>

                <Input.TextArea
                    value={reason}
                    onChange={(event) =>
                        setReason(event.target.value)
                    }
                    rows={4}
                    maxLength={200}
                    showCount
                    disabled={busy}
                    placeholder="请输入暂停原因"
                    style={{ marginTop: 8 }}
                />
            </Modal>
        </div>
    );
}
