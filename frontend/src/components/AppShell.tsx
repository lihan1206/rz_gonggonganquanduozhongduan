import {
  AlertOutlined,
  BellOutlined,
  DashboardOutlined,
  LogoutOutlined,
  TeamOutlined
} from "@ant-design/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Badge, Button, Drawer, Grid, Layout, List, Menu, Space, Typography, Avatar, Empty, message } from "antd";
import dayjs from "dayjs";
import { useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { apiClient } from "../api/client";
import { NotificationResponse, UserInfo } from "../api/types";

const { Header, Content, Sider } = Layout;

type Props = {
  user: UserInfo;
};

export function AppShell({ user }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const screens = Grid.useBreakpoint();
  const queryClient = useQueryClient();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const items = [
    { key: "/", icon: <DashboardOutlined />, label: "总览看板" },
    { key: "/alarms", icon: <AlertOutlined />, label: "报警工单" },
    ...(user.role === "admin" ? [{ key: "/users", icon: <TeamOutlined />, label: "处置人员" }] : [])
  ];

  const { data: notifications } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => (await apiClient.get<NotificationResponse>("/notifications")).data,
    refetchInterval: 15000
  });

  const readAllMutation = useMutation({
    mutationFn: async () => apiClient.post("/notifications/read-all"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      message.success("通知已全部标记为已读");
    }
  });

  return (
    <Layout className="app-shell">
      <Sider breakpoint="lg" collapsedWidth={screens.xs ? 0 : 80} width={240} className="app-sider">
        <div className="brand-block">
          <div className="brand-mark">安</div>
          <div>
            <Typography.Title level={5} style={{ margin: 0, color: "#fff" }}>
              公共安全多终端报警云协同系统
            </Typography.Title>
           
          </div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          items={items}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Space size={16}>
            <Avatar>{user.name.slice(0, 1)}</Avatar>
            <div>
              <Typography.Text strong>{user.name}</Typography.Text>
              <br />
              <Typography.Text type="secondary">
                {user.role === "admin" ? "管理员" : "普通上报用户"}
                {user.department ? ` · ${user.department}` : ""}
              </Typography.Text>
            </div>
          </Space>
          <Space>
            <Badge count={notifications?.unread_count ?? 0} size="small">
              <Button icon={<BellOutlined />} onClick={() => setDrawerOpen(true)}>
                通知中心
              </Button>
            </Badge>
            <Button
              icon={<LogoutOutlined />}
              onClick={() => {
                localStorage.removeItem("access_token");
                navigate("/login");
              }}
            >
              退出登录
            </Button>
          </Space>
        </Header>
        <Content className="app-content">
          <Outlet />
        </Content>
      </Layout>
      <Drawer
        title="通知中心"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        width={420}
        extra={
          <Button type="link" onClick={() => readAllMutation.mutate()} loading={readAllMutation.isPending}>
            全部已读
          </Button>
        }
      >
        {notifications?.items.length ? (
          <List
            dataSource={notifications.items}
            renderItem={(item) => (
              <List.Item style={{ alignItems: "flex-start" }}>
                <List.Item.Meta
                  title={
                    <Space>
                      <Typography.Text strong={!item.is_read}>{item.title}</Typography.Text>
                      {!item.is_read && <Badge status="processing" text="新消息" />}
                    </Space>
                  }
                  description={
                    <Space direction="vertical" size={4}>
                      <Typography.Text type="secondary">{item.content}</Typography.Text>
                      <Typography.Text type="secondary">{dayjs(item.created_at).format("YYYY-MM-DD HH:mm")}</Typography.Text>
                    </Space>
                  }
                />
              </List.Item>
            )}
          />
        ) : (
          <Empty description="暂无通知" />
        )}
      </Drawer>
    </Layout>
  );
}
