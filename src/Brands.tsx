import { useEffect, useState } from "react";
import {
    App as AntApp,
    Button,
    Card,
    Form,
    Input,
    InputNumber,
    Modal,
    Popconfirm,
    Space,
    Switch,
    Table,
    Tag,
} from "antd";

import {
    PlusOutlined,
    ReloadOutlined,
} from "@ant-design/icons";

import {
    getBrands,
    createBrand,
    updateBrand,
    deleteBrand,
    errorMessage,
} from "./api";

import type { Brand } from "./types";
import { PageHeader } from "./PageHeader";

export function Brands() {
    const { message } = AntApp.useApp();
    const [data, setData] = useState<Brand[]>([]);
    const [loading, setLoading] = useState(false);
    const [busy, setBusy] = useState(false);
    const [keyword, setKeyword] = useState("");
    const [open, setOpen] = useState(false);
    const [editing, setEditing] = useState<Brand | null>(null);

    const [form] = Form.useForm<Partial<Brand>>();

    async function load() {
        setLoading(true);

        try {
            setData(await getBrands());
        } catch (e) {
            message.error(errorMessage(e));
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        void load();
    }, []);

    function edit(brand: Brand | null) {
        setEditing(brand);
        form.resetFields();

        form.setFieldsValue(
            brand || {
                enabled: true,
                sort: 0,
            }
        );

        setOpen(true);
    }

    async function save(values: Partial<Brand>) {
        setBusy(true);

        try {
            const payload = {
                name: values.name?.trim(),
                nameEn: values.nameEn?.trim() || null,
                logoUrl: values.logoUrl?.trim() || null,
                sort: values.sort ?? 0,
                enabled: values.enabled ?? true,
            };

            if (editing) {
                await updateBrand(editing.id, payload);
            } else {
                await createBrand(payload);
            }

            message.success("品牌保存成功");
            setOpen(false);
            await load();
        } catch (e) {
            message.error(errorMessage(e));
        } finally {
            setBusy(false);
        }
    }

    async function remove(id: string) {
        try {
            await deleteBrand(id);
            message.success("品牌已删除");
            await load();
        } catch (e) {
            message.error(errorMessage(e));
        }
    }

    const filtered = data.filter(brand =>
        `${brand.name} ${brand.nameEn || ""}`
            .toLowerCase()
            .includes(keyword.trim().toLowerCase())
    );

    return (
        <>
            <PageHeader
                title="品牌管理"
                subtitle="统一管理商城品牌及关联商品。"
                extra={
                    <Space>
                        <Button
                            icon={<ReloadOutlined />}
                            loading={loading}
                            onClick={() => void load()}
                        >
                            刷新
                        </Button>

                        <Button
                            type="primary"
                            icon={<PlusOutlined />}
                            onClick={() => edit(null)}
                        >
                            新增品牌
                        </Button>
                    </Space>
                }
            />

            <Card className="data-card">
                <Input.Search
                    allowClear
                    placeholder="搜索品牌名称"
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                    style={{ maxWidth: 300, marginBottom: 20 }}
                />

                <Table<Brand>
                    rowKey="id"
                    loading={loading}
                    dataSource={filtered}
                    scroll={{ x: 800 }}
                    columns={[
                        {
                            title: "Logo",
                            dataIndex: "logoUrl",
                            render: url => url ? (
                                <img
                                    src={url}
                                    alt="品牌 Logo"
                                    style={{
                                        width: 48,
                                        height: 48,
                                        objectFit: "contain",
                                    }}
                                />
                            ) : "—",
                        },
                        {
                            title: "品牌名称",
                            dataIndex: "name",
                        },
                        {
                            title: "英文名称",
                            dataIndex: "nameEn",
                        },
                        {
                            title: "商品数量",
                            dataIndex: "productCount",
                        },
                        {
                            title: "排序",
                            dataIndex: "sort",
                        },
                        {
                            title: "状态",
                            dataIndex: "enabled",
                            render: enabled => (
                                <Tag color={enabled ? "green" : "default"}>
                                    {enabled ? "已启用" : "已停用"}
                                </Tag>
                            ),
                        },
                        {
                            title: "操作",
                            render: (_, brand) => (
                                <Space>
                                    <Button
                                        size="small"
                                        onClick={() => edit(brand)}
                                    >
                                        编辑
                                    </Button>

                                    <Popconfirm
                                        title="确认删除品牌？"
                                        onConfirm={() => remove(brand.id)}
                                    >
                                        <Button size="small" danger>
                                            删除
                                        </Button>
                                    </Popconfirm>
                                </Space>
                            ),
                        },
                    ]}
                />
            </Card>

            <Modal
                title={editing ? "编辑品牌" : "新增品牌"}
                open={open}
                confirmLoading={busy}
                onCancel={() => {
                    if (!busy) setOpen(false);
                }}
                onOk={() => form.submit()}
                okText="保存"
                cancelText="取消"
                forceRender
            >
                <Form
                    form={form}
                    layout="vertical"
                    onFinish={save}
                >
                    <Form.Item
                        name="name"
                        label="品牌名称"
                        rules={[{
                            required: true,
                            whitespace: true,
                        }]}
                    >
                        <Input maxLength={100} />
                    </Form.Item>

                    <Form.Item name="nameEn" label="英文名称">
                        <Input />
                    </Form.Item>

                    <Form.Item name="logoUrl" label="品牌 Logo 地址">
                        <Input placeholder="https://..." />
                    </Form.Item>

                    <Form.Item name="sort" label="排序权重">
                        <InputNumber precision={0} />
                    </Form.Item>

                    <Form.Item
                        name="enabled"
                        label="是否启用"
                        valuePropName="checked"
                    >
                        <Switch />
                    </Form.Item>
                </Form>
            </Modal>
        </>
    );
}
