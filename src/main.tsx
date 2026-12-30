import React from "react";
import ReactDOM from "react-dom/client";
import { ConfigProvider, App as AntApp } from "antd";
import zhCN from "antd/locale/zh_CN";
import { BrowserRouter } from "react-router-dom";
import "antd/dist/reset.css";
import "./style.css";
import App from "./App";
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ConfigProvider locale={zhCN} theme={{token:{colorPrimary:"#162a28",borderRadius:10,fontFamily:'Inter, -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif'},components:{Table:{headerBg:"#f7f8fa",headerColor:"#576170"},Layout:{bodyBg:"#f4f6f8",siderBg:"#111b22",headerBg:"#fff"}}}}>
      <AntApp><BrowserRouter><App/></BrowserRouter></AntApp>
    </ConfigProvider>
  </React.StrictMode>,
);
