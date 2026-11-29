'use client';

import {
  Logout as LogoutIcon,
  PersonOutlined as PersonIcon,
} from '@mui/icons-material';
import {
  Alert,
  Avatar,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MacroTargetsEditor } from '@/components/MacroTargetsEditor';
import { clearStoredUser, useActiveUser } from '@/lib/auth';
import { mealsApi } from '@/lib/meals-api';

export default function AccountPage() {
  const router = useRouter();
  const user = useActiveUser();
  const queryClient = useQueryClient();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  useEffect(() => {
    if (user === null) {
      router.replace('/sign-in');
    }
  }, [user, router]);

  const userQuery = useQuery({
    queryKey: ['currentUser', user],
    queryFn: () => mealsApi.getCurrentUser(),
    enabled: Boolean(user),
  });

  const deleteUserMutation = useMutation({
    mutationFn: () => mealsApi.deleteCurrentUser(),
    onSuccess: () => {
      clearStoredUser();
      queryClient.clear();
      router.replace('/sign-in');
    },
  });

  if (!user) {
    return null;
  }

  const handleLogout = () => {
    clearStoredUser();
    queryClient.clear();
    router.replace('/sign-in');
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography variant="h5" sx={{ fontWeight: 600 }}>
          Account
        </Typography>

        <Card variant="outlined">
          <CardContent>
            <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
              <Avatar
                sx={{ bgcolor: 'primary.main', color: 'primary.contrastText' }}
              >
                <PersonIcon />
              </Avatar>
              <Stack sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography
                  variant="h6"
                  sx={{ textTransform: 'capitalize' }}
                  noWrap
                >
                  {user}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Signed in on this device
                </Typography>
              </Stack>
              <Button
                variant="outlined"
                startIcon={<LogoutIcon />}
                onClick={handleLogout}
              >
                Logout
              </Button>
            </Stack>
          </CardContent>
        </Card>

        {userQuery.error && (
          <Alert severity="error">{userQuery.error.message}</Alert>
        )}

        {userQuery.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : userQuery.data ? (
          <MacroTargetsEditor key={userQuery.data.id} person={userQuery.data} />
        ) : null}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">Delete user</Typography>
              <Typography variant="body2" color="text.secondary">
                Delete &ldquo;{user}&rdquo; and all of their logged meals. This
                cannot be undone.
              </Typography>
              {deleteUserMutation.error && (
                <Alert severity="error">
                  {deleteUserMutation.error.message}
                </Alert>
              )}
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button
                  color="error"
                  variant="outlined"
                  disabled={deleteUserMutation.isPending}
                  onClick={() => {
                    deleteUserMutation.reset();
                    setConfirmDeleteOpen(true);
                  }}
                >
                  Delete user
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Dialog
        open={confirmDeleteOpen}
        onClose={() => {
          if (!deleteUserMutation.isPending) {
            setConfirmDeleteOpen(false);
          }
        }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Delete user</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Delete &ldquo;{user}&rdquo; and all of their logged meals? This
            cannot be undone.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setConfirmDeleteOpen(false)}
            disabled={deleteUserMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleteUserMutation.isPending}
            onClick={() => deleteUserMutation.mutate()}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
