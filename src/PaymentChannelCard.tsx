import { useEffect, useState } from "react";

import {
    App,
    Alert,
    Button,
    Card,
    Descriptions,
    Empty,
    Image,
    Space,
    Tag,
    Typography,
    Upload,
} from "antd";

import {
    StopOutlined,
    PlayCircleOutlined,
    UploadOutlined,
} from "@ant-design/icons";

import {
    uploadPaymentChannelQrcode,
    resumePaymentChannel,
} from "./api";

import { formatDate } from "./types";

import type {
    PaymentChannel,
    PaymentMethod,
} from "./types";

const { Text } = Typography;

export const paymentNames: Record<PaymentMethod, string> = {
    WECHAT: "微信支付",
    ALIPAY: "支付宝",
};

interface Props {
    method: PaymentMethod;
    channel?: PaymentChannel;
    globalEnabled: boolean;
    busy: boolean;
    execute: (
        action: () => Promise<unknown>,
        successText: string,
    ) => Promise<boolean>;
    onStop: (method: PaymentMethod) => void;
}

export function PaymentChannelCard({
    method,
    channel,
    globalEnabled,
    busy,
    execute,
    onStop,
}: Props) {
    const { message, modal } = App.useApp();

    const [file, setFile] = useState<File | null>(null);
    const [preview, setPreview] = useState("");

    const name = paymentNames[method];

    const isWechat = method === "WECHAT";

    const logo = isWechat
        ? "/images/payment/wechat-pay.svg"
        : "/images/payment/alipay.svg";

    const brandColor = isWechat
        ? "#07C160"
        : "#1677FF";

    const effectiveEnabled = Boolean(
        globalEnabled &&
        channel?.enabled &&
        channel.hasQrcode,
    );

    const canUpload = Boolean(
        channel &&
        !channel.enabled &&
        !busy,
    );

    useEffect(() => {
        if (!file) {
            setPreview("");
            return;
        }

        const url = URL.createObjectURL(file);

        setPreview(url);

        return () => URL.revokeObjectURL(url);
    }, [file]);

    function selectFile(selected: File) {
        if (!canUpload) {
            return Upload.LIST_IGNORE;
        }

        if (
            !["image/png", "image/jpeg", "image/webp"]
                .includes(selected.type)
        ) {
            message.error("仅支持 PNG、JPG、WEBP 图片");
            return Upload.LIST_IGNORE;
        }

        if (
            !selected.size ||
            selected.size > 2 * 1024 * 1024
        ) {
            message.error("图片大小必须在 2MB 以内");
            return Upload.LIST_IGNORE;
        }

        setFile(selected);

        return false;
    }

    function handleUpload() {
        if (!file || !canUpload) return;

        const selected = file;

        modal.confirm({
            title: `确认更换${name}二维码？`,
            content:
                `请确认图片属于正确的${name}收款账户。上传后该渠道仍保持停用。`,
            okText: "确认上传",
            cancelText: "取消",

            onOk: async () => {
                const success = await execute(
                    () => uploadPaymentChannelQrcode(
                        method,
                        selected,
                    ),
                    `${name}二维码更新成功`,
                );

                if (!success) {
                    throw new Error("上传失败");
                }

                setFile(null);
            },
        });
    }

    function handleResume() {
        if (!channel?.hasQrcode || busy) return;

        const version = channel.version;

        modal.confirm({
            title: `确认启用${name}？`,
            content: globalEnabled
                ? "请确认收款账户正确。启用后商城用户即可获取该二维码。"
                : "该渠道将被标记为启用，但全局暂停期间仍无法收款。",
            okText: "确认启用",
            cancelText: "取消",

            onOk: async () => {
                const success = await execute(
                    () => resumePaymentChannel(
                        method,
                        version,
                    ),
                    `${name}渠道已启用`,
                );

                if (!success) {
                    throw new Error("启用失败");
                }
            },
        });
    }

    return (
        <Card
            style={{
                height: "100%",
                borderTop: `3px solid ${brandColor}`,
            }}
            title={
                <Space>
                    <img
                        src={logo}
                        alt={name}
                        width={30}
                        height={30}
                        style={{ display: "block" }}
                    />
                    {name}
                </Space>
            }
            extra={
                <Tag color={
                    channel?.enabled
                        ? "success"
                        : "default"
                }>
                    {!channel
                        ? "状态未知"
                        : channel.enabled
                            ? "渠道已启用"
                            : "渠道已停用"}
                </Tag>
            }
        >
            <Space
                direction="vertical"
                size={16}
                style={{ width: "100%" }}
            >
                <Alert
                    showIcon
                    type={
                        effectiveEnabled
                            ? "success"
                            : "warning"
                    }
                    message={
                        effectiveEnabled
                            ? "商城收款正常"
                            : !channel
                                ? "支付配置不可用"
                                : !globalEnabled
                                    ? "全局收款已暂停"
                                    : !channel.hasQrcode
                                        ? "二维码未配置或不可用"
                                        : "当前渠道已停用"
                    }
                />

                <div
                    style={{
                        textAlign: "center",
                        padding: 20,
                        background: "#fafafa",
                        borderRadius: 12,
                        minHeight: 230,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    {channel?.qrcode ? (
                        <Image
                            src={channel.qrcode}
                            width={190}
                            alt={`${name}当前收款二维码`}
                        />
                    ) : (
                        <Empty description="尚未配置收款二维码" />
                    )}
                </div>

                <Descriptions column={1} size="small">
                    <Descriptions.Item label="配置版本">
                        {channel?.version ?? "—"}
                    </Descriptions.Item>

                    <Descriptions.Item label="更新时间">
                        {formatDate(channel?.updatedAt)}
                    </Descriptions.Item>

                    <Descriptions.Item label="暂停原因">
                        {channel?.suspendReason || "—"}
                    </Descriptions.Item>
                </Descriptions>

                <Space wrap>
                    <Button
                        danger
                        icon={<StopOutlined />}
                        disabled={
                            busy ||
                            !channel?.enabled
                        }
                        onClick={() => onStop(method)}
                    >
                        停用{name}
                    </Button>

                    <Button
                        type="primary"
                        icon={<PlayCircleOutlined />}
                        disabled={
                            busy ||
                            !channel?.hasQrcode ||
                            channel.enabled
                        }
                        onClick={handleResume}
                    >
                        启用{name}
                    </Button>
                </Space>

                <div
                    style={{
                        borderTop: "1px solid #f0f0f0",
                        paddingTop: 16,
                    }}
                >
                    <Space
                        direction="vertical"
                        size={12}
                        style={{ width: "100%" }}
                    >
                        <Text strong>更换收款二维码</Text>

                        <Text type="secondary">
                            更换前须独立停用该渠道，
                            不影响其他支付渠道。
                        </Text>

                        {preview && (
                            <div style={{ textAlign: "center" }}>
                                <Image
                                    src={preview}
                                    width={160}
                                    alt="待上传二维码"
                                />

                                <div style={{ marginTop: 8 }}>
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
                            disabled={!canUpload}
                        >
                            <Button
                                icon={<UploadOutlined />}
                                disabled={!canUpload}
                            >
                                选择二维码
                            </Button>
                        </Upload>

                        <Text type="secondary">
                            PNG / JPG / WEBP，最大 2MB
                        </Text>

                        <Space>
                            <Button
                                type="primary"
                                loading={busy}
                                disabled={!file || !canUpload}
                                onClick={handleUpload}
                            >
                                确认上传
                            </Button>

                            {file && (
                                <Button
                                    disabled={busy}
                                    onClick={() => setFile(null)}
                                >
                                    取消选择
                                </Button>
                            )}
                        </Space>
                    </Space>
                </div>
            </Space>
        </Card>
    );
}
