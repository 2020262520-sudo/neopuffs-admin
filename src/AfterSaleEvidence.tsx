import { useEffect, useRef, useState } from "react";

import {
    Alert,
    Button,
    Card,
    Image,
    Space,
    Typography,
} from "antd";

import {
    PictureOutlined,
    VideoCameraOutlined,
} from "@ant-design/icons";

import {
    getAfterSaleEvidence,
    errorMessage,
    type AfterSaleEvidence as Evidence,
} from "./api";

function EvidenceItem({
    item,
}: {
    item: Evidence;
}) {
    const [url, setUrl] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    const currentUrl = useRef("");
    const mounted = useRef(false);

    useEffect(() => {
        mounted.current = true;

        return () => {
            mounted.current = false;

            if (currentUrl.current) {
                URL.revokeObjectURL(currentUrl.current);
            }
        };
    }, []);

    const video = item.mimeType.startsWith("video/");

    async function load() {
        if (loading || url) return;

        setLoading(true);
        setError("");

        try {
            const blob = await getAfterSaleEvidence(item.id);

            if (!mounted.current) return;

            const nextUrl = URL.createObjectURL(blob);

            currentUrl.current = nextUrl;
            setUrl(nextUrl);
        } catch (e) {
            if (mounted.current) {
                setError(errorMessage(e));
            }
        } finally {
            if (mounted.current) {
                setLoading(false);
            }
        }
    }

    return (
        <Card size="small" style={{ marginBottom: 12 }}>
            <Space
                direction="vertical"
                style={{ width: "100%" }}
            >
                <Typography.Text strong>
                    {video
                        ? <VideoCameraOutlined />
                        : <PictureOutlined />}
                    {" "}
                    {video ? "视频凭证" : "照片凭证"}
                </Typography.Text>

                <Typography.Text type="secondary">
                    {item.originalName}
                    {" · "}
                    {(item.size / 1024 / 1024).toFixed(2)} MB
                </Typography.Text>

                {!url && (
                    <Button
                        loading={loading}
                        onClick={load}
                    >
                        {video ? "加载视频" : "查看照片"}
                    </Button>
                )}

                {url && (
                    video ? (
                        <video
                            src={url}
                            controls
                            playsInline
                            preload="metadata"
                            style={{
                                width: "100%",
                                maxHeight: 420,
                                background: "#000",
                                borderRadius: 8,
                            }}
                        />
                    ) : (
                        <Image
                            src={url}
                            width={180}
                            style={{
                                borderRadius: 8,
                                objectFit: "contain",
                            }}
                        />
                    )
                )}

                {url && (
                    <a
                        href={url}
                        download={item.originalName}
                    >
                        下载凭证
                    </a>
                )}

                {error && (
                    <Alert
                        type="error"
                        message={error}
                        showIcon
                    />
                )}
            </Space>
        </Card>
    );
}

export function AfterSaleEvidence({
    items,
}: {
    items: Evidence[];
}) {
    return (
        <Card
            title={`售后凭证（${items.length}）`}
            size="small"
        >
            {!items.length && (
                <Typography.Text type="secondary">
                    历史售后申请未上传凭证
                </Typography.Text>
            )}

            {items.map(item => (
                <EvidenceItem
                    key={item.id}
                    item={item}
                />
            ))}
        </Card>
    );
}
