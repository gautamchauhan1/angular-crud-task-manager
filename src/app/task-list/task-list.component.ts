import {
  AfterViewInit,
  Component,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { Subscription } from 'rxjs';
import { TaskService } from '../services/task.service';
import { NotificationService } from '../services/notification.service';
import { MatTableDataSource } from '@angular/material/table';
import { MatSort } from '@angular/material/sort';
import { MatPaginator } from '@angular/material/paginator';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';

export type PriorityFilter = 'all' | 'high' | 'medium' | 'low';

@Component({
  selector: 'app-task-list',
  templateUrl: './task-list.component.html',
  styleUrls: ['./task-list.component.scss'],
})
export class TaskListComponent implements OnInit, AfterViewInit, OnDestroy {
  constructor(
    private taskService: TaskService,
    private authService: AuthService,
    private notification: NotificationService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  @ViewChild(MatSort) htmlSort!: MatSort;
  @ViewChild(MatPaginator) htmlPaginator!: MatPaginator;

  private querySub?: Subscription;

  allTasksBackup: any[] = [];
  dataSource = new MatTableDataSource<any>([]);
  displayedColumns: string[] = ['title', 'priority', 'dueDate', 'actions'];

  selectedPriority: PriorityFilter = 'all';
  searchText = '';

  ngOnInit(): void {
    this.setupCombinedFilter();
    this.listenToQueryParams();
    this.getAllTasks();
  }

  ngAfterViewInit(): void {
    this.dataSource.sort = this.htmlSort;
    this.dataSource.paginator = this.htmlPaginator;
  }

  ngOnDestroy(): void {
    this.querySub?.unsubscribe();
  }

  private setupCombinedFilter(): void {
    this.dataSource.filterPredicate = (task: any, rawFilter: string) => {
      const { query, priority } = JSON.parse(rawFilter) as {
        query: string;
        priority: PriorityFilter;
      };

      const taskPriority = (task?.priority ?? '').toString().toLowerCase();
      const matchesPriority = priority === 'all' || taskPriority === priority;

      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        (task?.title ?? '').toString().toLowerCase().includes(q) ||
        taskPriority.includes(q);

      return matchesPriority && matchesQuery;
    };
  }

  private syncTableFilter(): void {
    this.dataSource.filter = JSON.stringify({
      query: this.searchText,
      priority: this.selectedPriority,
    });

    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
  }

  applyFilter(event: Event): void {
    this.searchText = (event.target as HTMLInputElement).value;
    this.syncTableFilter();
  }

  getAllTasks(): void {
    this.taskService.getTasks().subscribe({
      next: (res) => {
        this.allTasksBackup = res ?? [];
        this.dataSource.data = this.allTasksBackup;
        this.syncTableFilter();
        this.dataSource.sort = this.htmlSort;
        this.dataSource.paginator = this.htmlPaginator;
      },
      error: (err) => {
        console.log(err);
        this.notification.showError(
          'Error while fetching data, check json server is running or not',
        );
      },
    });
  }

  listenToQueryParams(): void {
    this.querySub = this.route.queryParams.subscribe((params) => {
      const raw = (params['priority'] ?? 'all').toString().toLowerCase();
      const valid: PriorityFilter[] = ['all', 'high', 'medium', 'low'];
      this.selectedPriority = valid.includes(raw as PriorityFilter)
        ? (raw as PriorityFilter)
        : 'all';
      this.syncTableFilter();
    });
  }

  updateURLFilter(priorityVal: PriorityFilter | null): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { priority: priorityVal === 'all' ? null : priorityVal },
      queryParamsHandling: 'merge',
    });
  }

  deleteTask(id: number): void {
    if (confirm('Are you sure, you want to delete this task?')) {
      this.taskService.deleteTask(id).subscribe({
        next: () => {
          this.notification.showSuccess('Deleted!');
          this.getAllTasks();
        },
        error: (err) => {
          console.log(err);
          this.notification.showError('error while deleting');
        },
      });
    }
  }

  logOut(): void {
    this.authService.logOut();
    this.router.navigate(['/login']);
  }
}
