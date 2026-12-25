import { afterNextRender, Component, ElementRef, effect, input, OnDestroy, ViewChild } from '@angular/core';
import type { ECharts, EChartsCoreOption } from 'echarts';

@Component({
  selector: 'app-tos-chart-wrapper',
  standalone: true,
  template: `
    <div class="w-full min-w-0 max-w-full" [style.height.px]="height()">
      <div #chartHost class="w-full h-full"></div>
    </div>
  `,
})
export class TosChartWrapperComponent implements OnDestroy {
  readonly option = input.required<EChartsCoreOption>();
  readonly height = input<number>(240);

  @ViewChild('chartHost', { static: true })
  private readonly chartHost!: ElementRef<HTMLDivElement>;

  private chart: ECharts | null = null;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    afterNextRender(async () => {
      const echarts = await import('echarts');
      this.chart = echarts.init(this.chartHost.nativeElement);
      this.chart.setOption(this.option());

      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          this.chart?.resize();
        });
        this.resizeObserver.observe(this.chartHost.nativeElement);
      }
    });

    effect(() => {
      const opt = this.option();
      this.chart?.setOption(opt, true);
    });
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    this.chart?.dispose();
  }
}
