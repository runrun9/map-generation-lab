mergeInto(LibraryManager.library, {
  WarehouseHUD: function(x,y,z,speed,passed,seconds,view,locked,yaw,pitch,hits) {
    if (typeof window !== 'undefined' && window.warehouseHUD)
      window.warehouseHUD(x,y,z,speed,passed,seconds,view,locked,yaw,pitch,hits);
  }
});
