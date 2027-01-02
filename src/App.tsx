import { Brands } from "./Brands";
import { AfterSales } from "./AfterSales";
import { SiteSettings } from "./SiteSettings";
import { useEffect, useState } from "react";
import { App as AntApp, Alert, Button, Card, Form, Input, Layout, Menu, Spin, Avatar, Space, Drawer } from "antd";
import { DashboardOutlined, AuditOutlined, ShoppingOutlined, InboxOutlined, CarOutlined, AppstoreOutlined, HistoryOutlined, LogoutOutlined, MenuOutlined, UserOutlined, LockOutlined, MobileOutlined } from "@ant-design/icons";
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { clearToken, errorMessage, getMe, getToken, login } from "./api";
import type { AdminUser } from "./types";
import { Dashboard } from "./Dashboard";
import { Orders } from "./Orders";
import { Products, InventoryLogs } from "./Products";
import { PaymentSettings } from "./PaymentSettings";

import { SafetyCertificateOutlined } from "@ant-design/icons";
const nav = [
  { key: "/brands", label: "品牌管理", icon: <AppstoreOutlined /> },

  { key: "/after-sales", label: "售后管理", icon: <AuditOutlined /> },
  { key: "/shipped", label: "已发货订单", icon: <CarOutlined /> },

  { key: "/site-settings", label: "网站装修", icon: <AppstoreOutlined /> },
  { key: "/", label: "工作台", icon: <DashboardOutlined /> },
  { key: "/verification", label: "订单核验", icon: <AuditOutlined /> },
  { key: "/orders", label: "全部订单", icon: <ShoppingOutlined /> },
  { key: "/shipping", label: "发货管理", icon: <CarOutlined /> },
  { key: "/products", label: "商品管理", icon: <AppstoreOutlined /> },
  { key: "/inventory", label: "库存管理", icon: <InboxOutlined /> },
  { key: "/logs", label: "库存流水", icon: <HistoryOutlined /> },
  {
    key: "/payment",
    label: "支付管理",
    icon: <SafetyCertificateOutlined />,
  },
];

function Brand() { return <div className="brand"><div className="brand-mark">N<span>.</span></div><div><strong>NEOPUFF</strong><small>管理后台</small></div></div>; }
function Login({ onLogin }: { onLogin: (user: AdminUser) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { message } = AntApp.useApp();
  async function submit(values: { phone: string; password: string }) {
    setBusy(true); setError("");
    try { const user = await login(values.phone.trim(), values.password); onLogin(user); message.success("登录成功"); }
    catch (e) { setError(errorMessage(e)); } finally { setBusy(false); }
  }
  return <main className="login-shell"><section className="login-brand"><Brand /><div><div className="hero-mark">N<span>.</span></div><h1>管理每一份订单。</h1><p>集中处理订单核验、商品资料与库存。</p></div><span className="login-foot">NeoPuff · 管理员专用</span></section><section className="login-main"><Card bordered={false} className="login-card"><h1>欢迎登录</h1><p className="muted">使用现有管理员账号登录</p>{error && <Alert type="error" showIcon message={error} style={{ marginBottom: 20 }} />}<Form layout="vertical" size="large" onFinish={submit} requiredMark={false}><Form.Item label="手机号码" name="phone" rules={[{ required: true, message: "请输入手机号" }]}><Input prefix={<MobileOutlined />} placeholder="请输入手机号码" autoComplete="username" /></Form.Item><Form.Item label="密码" name="password" rules={[{ required: true, message: "请输入密码" }]}><Input.Password prefix={<LockOutlined />} placeholder="请输入密码" autoComplete="current-password" /></Form.Item><Button type="primary" htmlType="submit" loading={busy} block>登录管理后台</Button></Form></Card></section></main>;
}

export default function App() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [mobile, setMobile] = useState(false);
  const navigate = useNavigate(), location = useLocation();
  const { message } = AntApp.useApp();
  useEffect(() => {
    let active = true;
    if (getToken()) getMe().then(result => { if (active) { if (result.role === "ADMIN") setUser(result); else clearToken(); } }).catch(() => { if (active) clearToken(); }).finally(() => { if (active) setChecking(false); });
    const expire = () => { setUser(null); setChecking(false); message.warning("会话已过期，请重新登录"); };
    window.addEventListener("admin-session-expired", expire);
    return () => { active = false; window.removeEventListener("admin-session-expired", expire); };
  }, [message]);
  if (checking) return <div className="center-screen"><Spin size="large" /></div>;
  if (!user) return <Login onLogin={value => { setUser(value); navigate("/", { replace: true }); }} />;
  function logout() { clearToken(); setUser(null); navigate("/", { replace: true }); }
  const menu = <Menu theme="dark" mode="inline" selectedKeys={[location.pathname]} items={nav.map(item => ({ ...item, label: <Link to={item.key}>{item.label}</Link> }))} onClick={() => setMobile(false)} />;
  return <Layout className="admin-shell">
    <Layout.Sider className="desktop-sider" width={226} theme="dark"><Brand /><div className="nav-label">运营管理</div>{menu}<div className="sider-foot"><span className="status-dot" /> 已登录</div></Layout.Sider>
    <Drawer title={<Brand />} placement="left" open={mobile} onClose={() => setMobile(false)} width={240} className="mobile-menu" styles={{ body: { padding: 0, background: "#111b22" }, header: { background: "#111b22", color: "#fff" } }}>{menu}</Drawer>
    <Layout className="main-layout">
      <Layout.Header className="topbar"><Space><Button className="mobile-toggle" type="text" icon={<MenuOutlined />} onClick={() => setMobile(true)} aria-label="菜单" /><span className="breadcrumb">管理中心 <span>/</span> {nav.find(n => n.key === location.pathname)?.label ?? "工作台"}</span></Space><Space size={12}><Avatar style={{ background: "#e5ece9", color: "#162a28" }} icon={<UserOutlined />} /><div className="top-user"><strong>{user.username}</strong><small>管理员</small></div><Button type="text" icon={<LogoutOutlined />} onClick={logout}>退出</Button></Space></Layout.Header>
      <Layout.Content className="page-content"><Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/verification" element={<Orders key="verification" fixedStatus="TOBEVERIFIED" title="订单核验" />} />
        <Route path="/orders" element={<Orders key="orders" title="全部订单" />} />
        <Route path="/shipping" element={<Orders key="shipping" fixedStatus="PENDING" title="发货管理" />} />
        <Route path="/brands" element={<Brands />} />
        <Route path="/products" element={<Products key="products" />} />
        <Route path="/inventory" element={<Products key="inventory" inventory />} />
        <Route path="/logs" element={<InventoryLogs />} />
        <Route
          path="/payment"
          element={<PaymentSettings />}
        />
        <Route path="/site-settings" element={<SiteSettings />} />
        <Route path="/after-sales" element={<AfterSales />} />
        <Route path="/shipped" element={<Orders key="shipped" fixedStatus="SHIPPING" title="已发货订单" />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes></Layout.Content>
      <Layout.Footer className="footer">NEOPUFF 管理后台</Layout.Footer>
    </Layout>
  </Layout>;
}

