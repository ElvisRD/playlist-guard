import { Component, inject, OnInit, signal } from '@angular/core';
import { Notification } from '../../services/notification/notification';
import { NotificationStatus } from '../../components/notifications/notification-status/notification-status';
import { NotificationForm } from '../../components/notifications/notification-form/notification-form';
import { NotificationSubscription, PlaylistSummary } from '../../models';
import { Dialog } from '../../services/dialog/dialog';
import { Toast } from '../../services/toast/toast';
import { Youtube } from '../../services/youtube/youtube';

@Component({
  selector: 'app-notification',
  imports: [NotificationStatus, NotificationForm],
  templateUrl: './notification.html',
  styleUrl: './notification.css',
  host: {
    class: 'flex flex-1 flex-col w-full h-full',
  },
})
export class NotificationComponent implements OnInit {
  private notificationService = inject(Notification);
  private dialogService = inject(Dialog);
  private toast = inject(Toast);
  private youtubeService = inject(Youtube);

  subscription = this.notificationService.subscription;
  loading = this.notificationService.loading;
  playlists = signal<PlaylistSummary[]>([]);
  playlistsAvailable = signal<PlaylistSummary[]>([]);
  testEmailLoading = signal(false);
  isEmailDisabled = signal(false);
  countdownEmail = signal(0);
  unsubscribeLoading = signal(false);

  ngOnInit() {
    this.loadStatus();
    this.loadPlaylists();
  }

  loadPlaylists() {
    this.youtubeService.getPlaylists().subscribe({
      next: (res) => {
        this.playlists.set(res.playlists ?? []);
        this.getAvailablePlaylists();
      },
      error: (err) => {
        console.error('Error al cargar playlists:', err);
      },
    });
  }

  loadStatus() {
    this.loading.set(true);
    this.notificationService.getStatus().subscribe({
      next: (sub) => {
        console.log(sub);
        this.notificationService.subscription.set(sub);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
      },
    });
  }

  getAvailablePlaylists() {
    const subIds = this.subscription()?.playlistIds || [];
    const available = this.playlists().filter((playlist) => !subIds.includes(playlist.id));
    this.playlistsAvailable.set(available);
  }

  onSubscribedPlaylists(playlistIds: string[]) {
  if (playlistIds.length === 0) return;

  this.playlistsAvailable.set(
    this.playlistsAvailable().filter((p) => !playlistIds.includes(p.id))
  );

  console.log(this.playlistsAvailable())

  const sub = this.subscription();

  if (sub) {
    this.notificationService.subscription.set({
      ...sub,
      playlistIds: [...(sub.playlistIds ?? []), ...playlistIds],
    });
  }

  this.toast.show('success', 'Suscripción actualizada correctamente');
}

  onSubscribed(subscription: NotificationSubscription) {
    console.log(subscription)
    /* this.notificationService.subscription.set(subscription);
    this.toast.show('success', 'Suscripción creada correctamente.'); */
  }

  sendTestEmail() {
    if(this.countdownEmail() > 0 || this.testEmailLoading()) return;

    this.testEmailLoading.set(true);
    this.notificationService.sendTestEmail().subscribe({
      next: () => {
        this.testEmailLoading.set(false);
        this.timerDisabledEmail(30);
        this.toast.show('success', 'Correo de prueba enviado correctamente.');
      },
      error: () => {
        this.testEmailLoading.set(false);
        this.toast.show('error', 'No se pudo enviar el correo de prueba.');
      },
    });
  }

  textUnsubscribe() {
    const sub = this.subscription();
    if (sub && sub.status === 'approved') {
      return 'Cancelar suscripción';
    }

    return 'Cancelar solicitud de suscripción';
  }


  timerDisabledEmail(seconds: number) {
    if (this.isEmailDisabled()) return;

    this.isEmailDisabled.set(true);
    this.countdownEmail.set(seconds);

    const interval = setInterval(() => {
      const currentCountdown = this.countdownEmail();
      if (currentCountdown > 0) {
        this.countdownEmail.set(currentCountdown - 1);
      } else {
        clearInterval(interval);
        this.isEmailDisabled.set(false);
      }
    }, 1000);
  }

  unsubscribe() {
    const sub = this.subscription();
    if (!sub) return;

    this.unsubscribeLoading.set(true);
    this.notificationService.unsubscribe(sub.id).subscribe({
      next: () => {
        this.unsubscribeLoading.set(false);
        this.notificationService.subscription.set(null);
        this.toast.show('success', 'Suscripción cancelada correctamente.');
      },
      error: () => {
        this.unsubscribeLoading.set(false);
        this.toast.show('error', 'No se pudo cancelar la suscripción.');
      },
    });
  }
}
