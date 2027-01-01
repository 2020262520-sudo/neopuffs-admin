import { useEffect, useState } from "react";

import {
    App,
    Alert,
    Button,
    Card,
    Col,
    Form,
    Image,
    Input,
    Row,
    Space,
    Spin,
    Switch,
    Tabs,
    Tag,
    Upload,
    Table,
} from "antd";

import {
    UploadOutlined,
    ReloadOutlined,
} from "@ant-design/icons";

import { getToken, errorMessage } from "./api";

interface Rule {
    label: string;
    fallback: string;
    width: number;
    height: number;
    maxKB: number;
    group: string;
    animated?: boolean;
}

interface Config {
    siteName: string;
    noticeEnabled: boolean;
    noticeText: string;
    assets: Record<string, string>;
    rules: Record<string, Rule>;
    details: {
        key: string;
        width: number;
        height: number;
        size: number;
    }[];
}

interface Log {
    id: string;
    operatorId: string;
    action: string;
    target: string;
    createdAt: string;
}

const base = (
    import.meta.env.VITE_API_BASE_URL || "/api"
).replace(/\/$/, "");

async function call<T>(
    path = "",
    options: RequestInit = {},
): Promise<T> {
    const headers = new Headers(options.headers);

    headers.set("Authorization", `Bearer ${getToken()}`);

    if (!(options.body instanceof FormData)) {
        headers.set("Content-Type", "application/json");
    }

    const response = await fetch(
        `${base}/admin/site-config${path}`,
        {
            ...options,
            headers,
            cache: "no-store",
        },
    );

    if (response.status === 401) {
        window.dispatchEvent(new Event("admin-session-expired"));
        throw new Error("登录状态已失效");
    }

    const data = await response.json();

    if (!response.ok) {
        throw new Error(
            Array.isArray(data.message)
                ? data.message.join("，")
                : data.message || "操作失败"
        );
    }

    return data as T;
}

export function SiteSettings() {
    const { message, modal } = App.useApp();

    const [config, setConfig] = useState<Config | null>(null);
    const [logs, setLogs] = useState<Log[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");

    const [form] = Form.useForm();

    async function load() {
        setLoading(true);
        setError("");

        try {
            const [data, records] = await Promise.all([
                call<Config>(),
                call<Log[]>("/logs"),
            ]);

            setConfig(data);
            setLogs(records);

            form.setFieldsValue({
                siteName: data.siteName,
                noticeEnabled: data.noticeEnabled,
                noticeText: data.noticeText,
            });
        } catch (e) {
            setError(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void load();
    }, []);

    async function save(values: unknown) {
        setBusy("config");

        try {
            await call("", {
                method: "PATCH",
                body: JSON.stringify(values),
            });

            message.success("网站配置已发布");
            await load();
        } catch (e) {
            message.error(errorMessage(e));
        } finally {
            setBusy("");
        }
    }

    async function upload(key: string, file: File) {
        if (!config || busy) return;

        const rule = config.rules[key];

        if (file.size > rule.maxKB * 1024) {
            message.error(`文件不能超过 ${rule.maxKB} KB`);
            return;
        }

        setBusy(key);

        try {
            const data = new FormData();
            data.append("file", file);

            await call(`/assets/${key}`, {
                method: "PUT",
                body: data,
            });

            message.success("图片已更新");
            await load();
        } catch (e) {
            message.error(errorMessage(e));
        } finally {
            setBusy("");
        }
    }

    function reset(key: string) {
        modal.confirm({
            title: "恢复默认图片",
            content: "商城将重新使用原始素材，确定继续吗？",
            okText: "确认恢复",
            cancelText: "取消",
            async onOk() {
                setBusy(key);

                try {
                    await call(`/assets/${key}`, {
                        method: "DELETE",
                    });

                    message.success("已恢复默认图片");
                    await load();
                } catch (e) {
                    message.error(errorMessage(e));
                } finally {
                    setBusy("");
                }
            },
        });
    }

    if (loading && !config) {
        return <Spin size="large" />;
    }

    if (!config) {
        return (
            <Alert
                type="error"
                showIcon
                message={error || "网站配置加载失败"}
                action={<Button onClick={load}>重试</Button>}
            />
        );
    }

    const groups = Array.from(
        new Set(
            Object.values(config.rules).map(rule => rule.group)
        )
    );

    function assetCard(key: string, rule: Rule) {
        const custom = config!.assets[key];

        const detail = config!.details.find(
            item => item.key === key
        );

        const src = custom || (
            rule.fallback.startsWith("http")
                ? rule.fallback
                : rule.fallback
                    ? `https://neopuffs.com${rule.fallback}`
                    : ""
        );

        return (
            <Col xs={24} sm={12} xl={8} key={key}>
                <Card
                    title={rule.label}
                    extra={
                        <Tag color={custom ? "green" : "default"}>
                            {custom ? "自定义" : "默认"}
                        </Tag>
                    }
                >
                    <div style={{
                        height: 160,
                        background: "#f5f5f5",
                        borderRadius: 10,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        overflow: "hidden",
                        marginBottom: 16,
                    }}>
                        {src ? (
                            <Image
                                src={src}
                                style={{
                                    maxWidth: "100%",
                                    maxHeight: 150,
                                    objectFit: "contain",
                                }}
                            />
                        ) : (
                            <span style={{ color: "#999" }}>
                                使用商城默认文字或图标
                            </span>
                        )}
                    </div>

                    <div style={{ fontSize: 12, color: "#666" }}>
                        <p>
                            推荐尺寸：{rule.width} × {rule.height} px
                        </p>
                        <p>
                            大小限制：{rule.maxKB} KB
                        </p>
                        <p>宽高限制：16–4096 px</p>
                        <p>
                            格式：PNG / JPG / WebP
                            {rule.animated ? " / GIF" : ""}
                        </p>

                        {detail && (
                            <p>
                                当前：{detail.width} × {detail.height} px
                                {" · "}
                                {Math.ceil(detail.size / 1024)} KB
                            </p>
                        )}
                    </div>

                    <Space wrap style={{ marginTop: 12 }}>
                        <Upload
                            showUploadList={false}
                            accept={rule.animated
                                ? "image/png,image/jpeg,image/webp,image/gif"
                                : "image/png,image/jpeg,image/webp"}
                            disabled={Boolean(busy)}
                            beforeUpload={file => {
                                void upload(key, file);
                                return false;
                            }}
                        >
                            <Button
                                type="primary"
                                icon={<UploadOutlined />}
                                loading={busy === key}
                                disabled={Boolean(busy)}
                            >
                                更换图片
                            </Button>
                        </Upload>

                        <Button
                            disabled={!custom || Boolean(busy)}
                            onClick={() => reset(key)}
                        >
                            恢复默认
                        </Button>
                    </Space>
                </Card>
            </Col>
        );
    }

    return (
        <Space direction="vertical" size={20} style={{ width: "100%" }}>
            <div style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
            }}>
                <div>
                    <h1 style={{ margin: 0 }}>网站装修</h1>
                    <p style={{ color: "#888" }}>
                        修改商城文案、Logo及展示素材
                    </p>
                </div>

                <Button
                    icon={<ReloadOutlined />}
                    loading={loading}
                    disabled={Boolean(busy)}
                    onClick={load}
                >
                    刷新
                </Button>
            </div>

            {error && <Alert type="error" message={error} />}

            <Card title="网站基础配置">
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={save}
                    disabled={Boolean(busy)}
                >
                    <Form.Item
                        name="siteName"
                        label="网站名称"
                        rules={[{ required: true }]}
                    >
                        <Input maxLength={50} showCount />
                    </Form.Item>

                    <Form.Item
                        name="noticeEnabled"
                        label="显示国家限制提示"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>

                    <Form.Item
                        name="noticeText"
                        label="国家限制提示文案"
                    >
                        <Input.TextArea
                            rows={3}
                            maxLength={200}
                            showCount
                        />
                    </Form.Item>

                    <Button
                        type="primary"
                        htmlType="submit"
                        loading={busy === "config"}
                    >
                        保存并发布
                    </Button>
                </Form>
            </Card>

            <Alert
                type="info"
                showIcon
                message="素材上传后立即发布，商城将在下一次刷新配置时更新。"
            />

            <Tabs items={[
                ...groups.map(group => ({
                    key: group,
                    label: group,
                    children: (
                        <Row gutter={[16, 16]}>
                            {Object.entries(config.rules)
                                .filter(([, rule]) => rule.group === group)
                                .map(([key, rule]) => assetCard(key, rule))}
                        </Row>
                    ),
                })),
                {
                    key: "logs",
                    label: "操作记录",
                    children: (
                        <Table
                            rowKey="id"
                            dataSource={logs}
                            pagination={{ pageSize: 10 }}
                            columns={[
                                {
                                    title: "操作",
                                    dataIndex: "action",
                                    render: (value: string) => ({
                                        UPDATE_CONFIG: "修改配置",
                                        UPLOAD_ASSET: "上传图片",
                                        RESET_ASSET: "恢复默认",
                                    }[value] || value),
                                },
                                {
                                    title: "修改项目",
                                    dataIndex: "target",
                                },
                                {
                                    title: "操作人ID",
                                    dataIndex: "operatorId",
                                },
                                {
                                    title: "操作时间",
                                    dataIndex: "createdAt",
                                    render: (value: string) =>
                                        new Date(value).toLocaleString(),
                                },
                            ]}
                        />
                    ),
                },
            ]} />
        </Space>
    );
}
