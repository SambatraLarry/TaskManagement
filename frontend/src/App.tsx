import { Navigate, Route, Routes } from "react-router-dom"
import MainLayout from "./layouts/MainLayout"
import ProjectLayout from "./layouts/ProjectLayout"
import ProtectedRoute from "./layouts/ProtectedRoute"
import Dashboard from "./pages/Dashboard/Dashboard"
import History from "./pages/History/History"
import Login from "./pages/Login/Login"
import NotFound from "./pages/NotFound/NotFound"
import Profile from "./pages/Profile/Profile"
import Board from "./pages/Project/Board"
import Calendar from "./pages/Project/Calendar"
import Members from "./pages/Project/Members"
import Settings from "./pages/Project/Settings"
import TaskList from "./pages/Project/TaskList"
import TaskPanel from "./pages/Project/TaskPanel"
import Projects from "./pages/Projects/Projects"
import Users from "./pages/Users/Users"

function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/projects" element={<Projects />} />
          <Route path="/projects/:projectId" element={<ProjectLayout />}>
            <Route index element={<Navigate to="board" replace />} />
            <Route element={<Board />}>
              <Route path="board" element={null} />
              <Route path="tasks/:taskId" element={<TaskPanel />} />
            </Route>
            <Route path="list" element={<TaskList />} />
            <Route path="calendar" element={<Calendar />} />
            <Route path="members" element={<Members />} />
            <Route path="settings" element={<Settings />} />
          </Route>
          <Route path="/users" element={<Users />} />
          <Route path="/history" element={<History />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Route>
    </Routes>
  )
}

export default App
