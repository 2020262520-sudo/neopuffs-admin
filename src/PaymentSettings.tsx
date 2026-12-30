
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
    Empty,
    Image,
    Input,
    Modal,
    Row,
    Space,
    Table,
    Tag,
    Typography,
    Upload,
} from "antd";

import {
    StopOutlined,
    PlayCircleOutlined,
    UploadOutlined,
    ReloadOutlined,
    SafetyCertificateOutlined,
    WechatOutlined,
    HistoryOutlined,
} from "@ant-design/icons";

import {
    getPaymentConfig,
    getPaymentLogs,
    uploadPaymentQrcode,
    stopPayment,
    resumePayment,
    errorMessage,
} from "./api";

import {
    formatDate,
} from "./types";

import type {
    PaymentConfig,
    PaymentOperationLog,
} from "./types";

const { Title, Text } = Typography;

const actionLabels: Record<string, string> = {
    UPDATE_QRCODE: "更换二维码",
    STOP_PAYMENT: "紧急停止",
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

    // 停止收款弹窗
    const [stopOpen, setStopOpen] = useState(false);

    const [reason, setReason] = useState(
        "收款系统临时维护，请稍后再试",
    );

    // 二维码上传
    const [file, setFile] = useState<File | null>(
        null,
    );

    const [preview, setPreview] = useState("");

    // 操作日志
    const [logs, setLogs] =
        useState<PaymentOperationLog[]>([]);

    const [logsLoading, setLogsLoading] =
        useState(false);

    const [page, setPage] = useState(1);

    const [total, setTotal] = useState(0);

    const pageSize = 20;

    // ======================================
    // 加载支付配置
    // ======================================

    async function loadConfig() {
        setLoading(true);
        setLoadError("");

        try {
            const result =
                await getPaymentConfig();

            setConfig(result);
        } catch (error) {
            setConfig(null);
            setLoadError(errorMessage(error));
        } finally {
            setLoading(false);
        }
    }

    // ======================================
    // 加载操作日志
    // ======================================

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

    // ======================================
    // 图片预览及资源释放
    // ======================================

    useEffect(() => {
        if (!file) {
            setPreview("");
            return;
        }

        const url = URL.createObjectURL(file);

        setPreview(url);

        return () => {
            URL.revokeObjectURL(url);
        };
    }, [file]);

    // ======================================
    // 统一执行支付管理操作
    // ======================================

    async function execute(
        action: () => Promise<PaymentConfig>,
        successText: string,
    ) {
        if (lock.current) return false;

        lock.current = true;
        setBusy(true);

        try {
            const result = await action();

            setConfig(result);
            setLoadError("");

            message.success(successText);

            await loadLogs(1);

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

    // ======================================
    // 紧急停止
    // ======================================

    async function handleStop() {
        const text = reason.trim();

        if (!text || text.length > 200) {
            message.warning(
                "请输入有效的暂停原因",
            );
            return;
        }

        const success = await execute(
            () => stopPayment(text),
            "已紧急停止商城收款",
        );

        if (success) {
            setStopOpen(false);
        }
    }

    // ======================================
    // 恢复收款
    // ======================================

    function handleResume() {
        if (!config?.hasQrcode) {
            message.warning(
                "请先配置有效的收款二维码",
            );
            return;
        }

        const version = config.version;

        modal.confirm({
            title: "确认恢复商城收款？",

            content:
                "请确认当前二维码及收款账户正确。恢复后商城用户将能够重新获取二维码。",

            okText: "确认恢复",

            cancelText: "取消",

            onOk: async () => {
                const success = await execute(
                    () => resumePayment(version),
                    "商城收款服务已恢复",
                );

                if (!success) {
                    throw new Error(
                        "恢复收款失败",
                    );
                }
            },
        });
    }

    // ======================================
    // 选择二维码
    // ======================================

    function selectFile(selected: File) {
        const allowed = [
            "image/png",
            "image/jpeg",
            "image/webp",
        ];

        if (!allowed.includes(selected.type)) {
            message.error(
                "仅支持 PNG、JPG、WEBP 图片",
            );

            return Upload.LIST_IGNORE;
        }

        if (
            selected.size >
            2 * 1024 * 1024
        ) {
            message.error(
                "图片大小不能超过 2MB",
            );

            return Upload.LIST_IGNORE;
        }

        setFile(selected);

        return false;
    }

    // ======================================
    // 确认上传
    // ======================================

    function handleUpload() {
        if (!file || !config) return;

        if (config.enabled) {
            message.warning(
                "请先停止收款",
            );
            return;
        }

        const selected = file;

        modal.confirm({
            title: "确认更换收款二维码？",

            content:
                "请核对二维码所属收款账户。上传后支付服务仍保持暂停，需要手动恢复。",

            okText: "确认上传",

            cancelText: "取消",

            onOk: async () => {
                const success = await execute(
                    () =>
                        uploadPaymentQrcode(
                            selected,
                        ),
                    "收款二维码更新成功",
                );

                if (!success) {
                    throw new Error(
                        "二维码上传失败",
                    );
                }

                setFile(null);
            },
        });
    }

    return (
        <div>
            {/* 页面标题 */}
            <Row
                justify="space-between"
                align="middle"
                gutter={[16, 16]}
                style={{ marginBottom: 24 }}
            >
                <Col>
                    <Title
                        level={3}
                        style={{ margin: 0 }}
                    >
                        支付管理
                    </Title>

                    <Text type="secondary">
                        管理商城收款渠道与支付安全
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

            {/* 全局支付状态 */}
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
                    config ? (
                        <Tag
                            color={
                                config.enabled
                                    ? "success"
                                    : "error"
                            }
                        >
                            {config.enabled
                                ? "收款已开启"
                                : "收款已暂停"}
                        </Tag>
                    ) : (
                        <Tag>状态未知</Tag>
                    )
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
                                    : config.enabled
                                        ? "#16a34a"
                                        : "#dc2626",
                            }}
                        >
                            {!config
                                ? "支付状态未知"
                                : config.enabled
                                    ? "支付服务运行中"
                                    : "支付服务已暂停"}
                        </Title>

                        <Text type="secondary">
                            {config?.enabled
                                ? "商城用户可以获取收款二维码。"
                                : config?.suspendReason ||
                                "请确认当前支付配置。"}
                        </Text>

                        <Descriptions
                            column={1}
                            size="small"
                            style={{ marginTop: 24 }}
                        >
                            <Descriptions.Item
                                label="配置版本"
                            >
                                {config?.version ?? "—"}
                            </Descriptions.Item>

                            <Descriptions.Item
                                label="最后更新时间"
                            >
                                {formatDate(
                                    config?.updatedAt,
                                )}
                            </Descriptions.Item>

                            <Descriptions.Item
                                label="收款二维码"
                            >
                                {config?.hasQrcode
                                    ? "已配置"
                                    : "未配置或不可用"}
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
                                disabled={busy || loading}
                                onClick={() =>
                                    setStopOpen(true)
                                }
                                style={{ height: 52 }}
                            >
                                紧急停止收款
                            </Button>

                            <Button
                                size="large"
                                block
                                icon={
                                    <PlayCircleOutlined />
                                }
                                disabled={
                                    busy ||
                                    loading ||
                                    !config ||
                                    config.enabled ||
                                    !config.hasQrcode
                                }
                                onClick={handleResume}
                            >
                                恢复收款服务
                            </Button>

                            <Text type="secondary">
                                停止收款不会影响已有订单、
                                付款核验和发货。
                            </Text>
                        </Space>
                    </Col>
                </Row>
            </Card>

            {/* 二维码管理 */}
            <Row
                gutter={[20, 20]}
                style={{ marginBottom: 20 }}
            >
                <Col xs={24} lg={12}>
                    <Card
                        title={
                            <Space>
                                <WechatOutlined
                                    style={{
                                        color: "#07c160",
                                    }}
                                />
                                当前微信收款二维码
                            </Space>
                        }
                        extra={
                            <Tag
                                color={
                                    config?.hasQrcode
                                        ? "green"
                                        : "default"
                                }
                            >
                                {config?.hasQrcode
                                    ? "已配置"
                                    : "未配置"}
                            </Tag>
                        }
                    >
                        <div
                            style={{
                                textAlign: "center",
                                padding: 16,
                            }}
                        >
                            {config?.qrcode ? (
                                <Image
                                    src={config.qrcode}
                                    width={220}
                                    alt="当前收款二维码"
                                />
                            ) : (
                                <Empty
                                    description="尚未配置收款二维码"
                                />
                            )}
                        </div>

                        {!config?.enabled && (
                            <Alert
                                type="warning"
                                showIcon
                                message="当前未向商城开放收款"
                            />
                        )}

                        {config?.enabled &&
                            !config.hasQrcode && (
                                <Alert
                                    type="error"
                                    showIcon
                                    message="收款已开启，但二维码文件不可用"
                                />
                            )}
                    </Card>
                </Col>

                <Col xs={24} lg={12}>
                    <Card title="更换收款二维码">
                        <Space
                            direction="vertical"
                            size={16}
                            style={{ width: "100%" }}
                        >
                            <Alert
                                type="info"
                                showIcon
                                message="更换二维码前必须停止收款"
                                description="上传后请核对收款账户，再手动恢复支付服务。"
                            />

                            {preview && (
                                <div
                                    style={{
                                        textAlign:
                                            "center",
                                    }}
                                >
                                    <Image
                                        src={preview}
                                        width={180}
                                        alt="新二维码预览"
                                    />

                                    <div
                                        style={{
                                            marginTop: 8,
                                        }}
                                    >
                                        <Text type="secondary">
                                            {file?.name}
                                        </Text>
                                    </div>
                                </div>
                            )}

                            <Upload
                                accept="image/png,image/jpeg,image/webp"
                                maxCount={1}
                                showUploadList={false}
                                beforeUpload={selectFile}
                                disabled={
                                    busy ||
                                    !config ||
                                    config.enabled
                                }
                            >
                                <Button
                                    icon={<UploadOutlined />}
                                    disabled={
                                        busy ||
                                        !config ||
                                        config.enabled
                                    }
                                >
                                    选择二维码图片
                                </Button>
                            </Upload>

                            <Text type="secondary">
                                支持 PNG / JPG / WEBP，
                                最大 2MB。
                            </Text>

                            <Space>
                                <Button
                                    type="primary"
                                    loading={busy}
                                    disabled={
                                        !file ||
                                        !config ||
                                        config.enabled
                                    }
                                    onClick={handleUpload}
                                >
                                    确认上传
                                </Button>

                                {file && (
                                    <Button
                                        disabled={busy}
                                        onClick={() =>
                                            setFile(null)
                                        }
                                    >
                                        取消选择
                                    </Button>
                                )}
                            </Space>
                        </Space>
                    </Card>
                </Col>
            </Row>

            {/* 操作日志 */}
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
                    scroll={{ x: 760 }}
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
                            title: "操作类型",
                            dataIndex: "action",
                            width: 140,
                            render: (value: string) => (
                                <Tag
                                    color={
                                        actionColors[value]
                                    }
                                >
                                    {actionLabels[value] ||
                                        value}
                                </Tag>
                            ),
                        },
                        {
                            title: "操作管理员",
                            dataIndex: "operatorName",
                            width: 140,
                            render: (
                                value,
                                record,
                            ) =>
                                value ||
                                record.operatorId,
                        },
                        {
                            title: "操作原因",
                            dataIndex: "reason",
                            render: (value) =>
                                value || "—",
                        },
                        {
                            title: "配置版本",
                            width: 100,
                            render: (_, record) =>
                                String(
                                    record.afterData
                                        ?.version ?? "—",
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

            {/* 紧急停止确认弹窗 */}
            <Modal
                title="紧急停止商城收款"
                open={stopOpen}
                onCancel={() => {
                    if (!busy) setStopOpen(false);
                }}
                onOk={handleStop}
                okText="确认紧急停止"
                cancelText="取消"
                confirmLoading={busy}
                okButtonProps={{
                    danger: true,
                    disabled: !reason.trim(),
                }}
                closable={!busy}
                maskClosable={false}
                cancelButtonProps={{
                    disabled: busy,
                }}
            >
                <Alert
                    type="error"
                    showIcon
                    message="停止后商城将无法获取新的收款二维码"
                    description="已经付款的订单仍可提交凭证、人工核验及发货。已被保存的静态二维码不会自动失效。"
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
                    placeholder="请输入暂停收款原因"
                    style={{ marginTop: 8 }}
                />
            </Modal>
        </div>
    );
}
